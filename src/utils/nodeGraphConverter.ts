import {
  DialogueGraphData,
  DialogueGraphEdge,
  DialogueGraphNode,
  EventCommand,
} from '../types/engine';

/**
 * Converts a linear or nested list of EventCommands into a DialogueGraphData structure.
 */
export function convertCommandsToGraph(commands: EventCommand[]): DialogueGraphData {
  const nodes: DialogueGraphNode[] = [];
  const edges: DialogueGraphEdge[] = [];

  let startNodeId: string | undefined = undefined;
  let currentX = 60;
  let currentY = 140;

  function processCommandList(
    cmdList: EventCommand[],
    startX: number,
    startY: number,
    incomingNodeId?: string,
    incomingPortId = 'out'
  ): { firstNodeId?: string; lastNodeId?: string } {
    let prevId = incomingNodeId;
    let prevPort = incomingPortId;
    let firstId: string | undefined = undefined;
    let posX = startX;
    let posY = startY;

    for (let i = 0; i < cmdList.length; i++) {
      const cmd = cmdList[i];
      const nodeId = 'node_' + Math.random().toString(36).slice(2, 9);
      if (!firstId) firstId = nodeId;

      if (cmd.type === 'ShowText') {
        nodes.push({
          id: nodeId,
          type: 'Dialogue',
          title: `Dialogue: ${cmd.speaker || 'Narrator'}`,
          x: posX,
          y: posY,
          speaker: cmd.speaker,
          text: cmd.text,
          typewriterSpeed: cmd.typewriterSpeed,
          position: cmd.position,
        });

        if (prevId) {
          edges.push({
            id: `edge_${prevId}_${nodeId}`,
            fromNodeId: prevId,
            fromPortId: prevPort,
            toNodeId: nodeId,
            toPortId: 'in',
          });
        }

        prevId = nodeId;
        prevPort = 'out';
        posX += 300;
      } else if (cmd.type === 'ShowChoices') {
        const choiceList = cmd.branches.map((b, idx) => ({
          id: `choice_${idx}`,
          label: b.label || `Choice ${idx + 1}`,
        }));

        nodes.push({
          id: nodeId,
          type: 'Choice',
          title: 'Choices Branch',
          x: posX,
          y: posY,
          text: cmd.prompt,
          choices: choiceList,
        });

        if (prevId) {
          edges.push({
            id: `edge_${prevId}_${nodeId}`,
            fromNodeId: prevId,
            fromPortId: prevPort,
            toNodeId: nodeId,
            toPortId: 'in',
          });
        }

        // Process each choice branch vertically staggered
        let branchOffsetY = -((cmd.branches.length - 1) * 90);
        for (let bIdx = 0; bIdx < cmd.branches.length; bIdx++) {
          const branch = cmd.branches[bIdx];
          if (branch.commands && branch.commands.length > 0) {
            processCommandList(
              branch.commands,
              posX + 320,
              posY + branchOffsetY,
              nodeId,
              `choice_${bIdx}`
            );
          }
          branchOffsetY += 160;
        }

        prevId = undefined; // Choices split out; subsequent main commands don't connect directly unless merged
        posX += 340;
      } else if (cmd.type === 'IfCondition') {
        nodes.push({
          id: nodeId,
          type: 'Condition',
          title: `Condition: ${cmd.key}`,
          x: posX,
          y: posY,
          condition: {
            sourceType: cmd.sourceType === 'Formula' || cmd.sourceType === 'KeyInput' ? 'Variable' : cmd.sourceType,
            key: cmd.key,
            operator: cmd.operator,
            compareValue: cmd.compareValue,
          },
        });

        if (prevId) {
          edges.push({
            id: `edge_${prevId}_${nodeId}`,
            fromNodeId: prevId,
            fromPortId: prevPort,
            toNodeId: nodeId,
            toPortId: 'in',
          });
        }

        if (cmd.thenCommands && cmd.thenCommands.length > 0) {
          processCommandList(cmd.thenCommands, posX + 300, posY - 100, nodeId, 'true');
        }
        if (cmd.elseCommands && cmd.elseCommands.length > 0) {
          processCommandList(cmd.elseCommands, posX + 300, posY + 120, nodeId, 'false');
        }

        prevId = undefined;
        posX += 320;
      } else {
        // Generic Action / Command Node
        nodes.push({
          id: nodeId,
          type: 'Action',
          title: `Action: ${cmd.type}`,
          x: posX,
          y: posY,
          actionCommand: cmd,
        });

        if (prevId) {
          edges.push({
            id: `edge_${prevId}_${nodeId}`,
            fromNodeId: prevId,
            fromPortId: prevPort,
            toNodeId: nodeId,
            toPortId: 'in',
          });
        }

        prevId = nodeId;
        prevPort = 'out';
        posX += 260;
      }
    }

    return { firstNodeId: firstId, lastNodeId: prevId };
  }

  if (commands.length > 0) {
    const res = processCommandList(commands, currentX, currentY);
    startNodeId = res.firstNodeId;
  } else {
    // Empty starter dialogue node
    const rootId = 'node_start';
    nodes.push({
      id: rootId,
      type: 'Dialogue',
      title: 'Initial Dialogue',
      x: 100,
      y: 160,
      speaker: 'Elder',
      text: 'Chào dũng sĩ, bạn đã sẵn sàng bước vào hành trình chưa?',
      typewriterSpeed: 45,
      position: 'Bottom',
    });
    startNodeId = rootId;
  }

  return { nodes, edges, startNodeId };
}

/**
 * Converts a DialogueGraphData DAG into an ordered EventCommand[] list.
 */
export function convertGraphToCommands(graph: DialogueGraphData): EventCommand[] {
  if (!graph || graph.nodes.length === 0) return [];

  const nodeMap = new Map<string, DialogueGraphNode>();
  for (const n of graph.nodes) {
    nodeMap.set(n.id, n);
  }

  // Find root node (either startNodeId or first node with no incoming edges)
  const incomingCounts = new Map<string, number>();
  for (const n of graph.nodes) incomingCounts.set(n.id, 0);
  for (const e of graph.edges) {
    incomingCounts.set(e.toNodeId, (incomingCounts.get(e.toNodeId) || 0) + 1);
  }

  let rootId = graph.startNodeId;
  if (!rootId || !nodeMap.has(rootId)) {
    const roots = graph.nodes.filter((n) => (incomingCounts.get(n.id) || 0) === 0);
    rootId = roots[0]?.id ?? graph.nodes[0]?.id;
  }

  const visited = new Set<string>();

  function traverseNode(nodeId?: string): EventCommand[] {
    if (!nodeId || visited.has(nodeId)) return [];
    const node = nodeMap.get(nodeId);
    if (!node) return [];

    visited.add(nodeId);
    const result: EventCommand[] = [];

    // Find outgoing edges from this node
    const outgoing = graph.edges.filter((e) => e.fromNodeId === nodeId);

    switch (node.type) {
      case 'Dialogue': {
        result.push({
          id: 'cmd_' + Math.random().toString(36).slice(2, 9),
          type: 'ShowText',
          speaker: node.speaker || 'Narrator',
          text: node.text || '',
          typewriterSpeed: node.typewriterSpeed || 45,
          position: node.position || 'Bottom',
        });
        const nextEdge = outgoing.find((e) => e.fromPortId === 'out');
        if (nextEdge) {
          result.push(...traverseNode(nextEdge.toNodeId));
        }
        break;
      }
      case 'Choice': {
        const branches = (node.choices || [{ id: 'choice_0', label: 'Tiếp tục' }]).map(
          (c, idx) => {
            const edge = outgoing.find(
              (e) => e.fromPortId === c.id || e.fromPortId === `choice_${idx}`
            );
            const branchCommands = edge ? traverseNode(edge.toNodeId) : [];
            return {
              label: c.label,
              commands: branchCommands,
            };
          }
        );
        result.push({
          id: 'cmd_' + Math.random().toString(36).slice(2, 9),
          type: 'ShowChoices',
          prompt: node.text || 'Lựa chọn của bạn:',
          cancelType: 0,
          branches,
        });
        break;
      }
      case 'Condition': {
        const cond = node.condition || {
          sourceType: 'Switch' as const,
          key: 'quest_accepted',
          operator: 'Equals' as const,
          compareValue: 'true',
        };
        const trueEdge = outgoing.find((e) => e.fromPortId === 'true');
        const falseEdge = outgoing.find((e) => e.fromPortId === 'false');
        result.push({
          id: 'cmd_' + Math.random().toString(36).slice(2, 9),
          type: 'IfCondition',
          sourceType: cond.sourceType,
          key: cond.key,
          operator: cond.operator,
          compareValue: cond.compareValue,
          thenCommands: trueEdge ? traverseNode(trueEdge.toNodeId) : [],
          elseCommands: falseEdge ? traverseNode(falseEdge.toNodeId) : [],
        });
        break;
      }
      case 'Action': {
        if (node.actionCommand) {
          result.push(node.actionCommand);
        } else {
          result.push({
            id: 'cmd_' + Math.random().toString(36).slice(2, 9),
            type: 'PlaySE',
            audioId: 'assets/audio/sfx/chime.wav',
            volume: 0.8,
          });
        }
        const nextEdge = outgoing.find((e) => e.fromPortId === 'out');
        if (nextEdge) {
          result.push(...traverseNode(nextEdge.toNodeId));
        }
        break;
      }
      case 'Exit': {
        result.push({
          id: 'cmd_' + Math.random().toString(36).slice(2, 9),
          type: 'ExitEventProcessing',
        });
        break;
      }
    }

    return result;
  }

  const generated = traverseNode(rootId);

  // If there are unvisited disconnected nodes (e.g. secondary branches), append them cleanly
  for (const n of graph.nodes) {
    if (!visited.has(n.id) && (incomingCounts.get(n.id) || 0) === 0) {
      generated.push(...traverseNode(n.id));
    }
  }

  return generated;
}
