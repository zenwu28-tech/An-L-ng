using System.Globalization;
using System.Numerics;
using System.Text.Json;
using ImGuiNET;
using MakerForge2D.Core;
using MakerForge2D.Models;
using Raylib_cs;
using rlImGui_cs;

namespace MakerForge2D.Editor;

public class DatabaseEditorWindow
{
    private int _selectedTableIdx;
    private int _selectedRowIdx;
    private string _newColKey = "newField";
    private int _newColTypeIdx;
    private string _newColRefTable = "Items";
    private string _newArrayElement = string.Empty;
    private string _lastFormulaPreview = string.Empty;

    private static readonly string[] FieldTypes =
    {
        "Int", "Float", "String", "MultilineText", "Bool", "Color",
        "IconRef", "SpriteRef", "AudioRef", "TableRef", "Array", "StatCurve", "Formula"
    };

    public void DrawWindow(ref bool isOpen, CustomDatabaseData db, ResourceManagerWindow resources, AudioManager? audio = null)
    {
        ImGui.SetNextWindowSize(new Vector2(960, 620), ImGuiCond.FirstUseEver);
        if (!ImGui.Begin("Rich Custom Database (F9)", ref isOpen))
        {
            ImGui.End();
            return;
        }

        if (db.Tables.Count == 0)
        {
            ImGui.TextDisabled("No tables in database.");
            ImGui.End();
            return;
        }

        // Top Table Tabs
        for (int i = 0; i < db.Tables.Count; i++)
        {
            if (i > 0) ImGui.SameLine();
            bool active = i == _selectedTableIdx;
            if (active) ImGui.PushStyleColor(ImGuiCol.Button, new Vector4(0.22f, 0.45f, 0.85f, 1f));
            if (ImGui.Button(db.Tables[i].DisplayName))
            {
                _selectedTableIdx = i;
                _selectedRowIdx = 0;
            }
            if (active) ImGui.PopStyleColor();
        }

        var table = db.Tables[Math.Clamp(_selectedTableIdx, 0, db.Tables.Count - 1)];
        ImGui.Separator();

        // Schema Extension Bar
        ImGui.SetNextItemWidth(140);
        ImGui.InputText("##newColKey", ref _newColKey, 32);
        ImGui.SameLine();
        ImGui.SetNextItemWidth(130);
        ImGui.Combo("##newColType", ref _newColTypeIdx, FieldTypes, FieldTypes.Length);
        if (FieldTypes[_newColTypeIdx] == "TableRef")
        {
            ImGui.SameLine();
            ImGui.SetNextItemWidth(110);
            ImGui.InputText("Ref Table", ref _newColRefTable, 32);
        }
        ImGui.SameLine();
        if (ImGui.Button("+ Add Column") && !string.IsNullOrWhiteSpace(_newColKey))
        {
            string fType = FieldTypes[_newColTypeIdx];
            table.Schema.Add(new DatabaseFieldSchema
            {
                FieldKey = _newColKey.Trim(),
                Label = _newColKey.Trim(),
                Type = fType,
                ReferenceTable = fType == "TableRef" ? _newColRefTable : string.Empty,
                DefaultValue = GetDefaultForType(fType)
            });
        }
        ImGui.SameLine();
        if (ImGui.Button("+ Add Row"))
        {
            var row = new DatabaseRow { Id = $"{table.TableId.ToLower()}_{table.Rows.Count + 1}" };
            foreach (var f in table.Schema) row.Values[f.FieldKey] = f.DefaultValue;
            table.Rows.Add(row);
            _selectedRowIdx = table.Rows.Count - 1;
        }
        if (table.TableId.Equals("StatusEffects", StringComparison.OrdinalIgnoreCase))
        {
            ImGui.SameLine();
            if (ImGui.Button("+ Load Status Presets"))
            {
                foreach (var preset in GameSystemConfig.CreateBuiltinStatusEffects())
                {
                    if (table.Rows.Any(r => r.Id == preset.Id)) continue;
                    table.Rows.Add(new DatabaseRow
                    {
                        Id = preset.Id,
                        Values = new Dictionary<string, string>
                        {
                            ["name"] = preset.Name,
                            ["badge"] = preset.Badge,
                            ["category"] = preset.Category,
                            ["description"] = preset.Description,
                            ["color"] = preset.Color,
                            ["durationTurns"] = preset.DurationTurns.ToString(CultureInfo.InvariantCulture),
                            ["secondsPerTurn"] = preset.SecondsPerTurn.ToString("0.##", CultureInfo.InvariantCulture),
                            ["tickDamageFormula"] = preset.TickDamageFormula,
                            ["tickIntervalSeconds"] = preset.TickIntervalSeconds.ToString("0.##", CultureInfo.InvariantCulture),
                            ["preventsMovement"] = preset.PreventsMovement ? "true" : "false",
                            ["preventsAction"] = preset.PreventsAction ? "true" : "false",
                            ["breaksOnDamage"] = preset.BreaksOnDamage ? "true" : "false",
                            ["moveSpeedMultiplier"] = preset.MoveSpeedMultiplier.ToString("0.##", CultureInfo.InvariantCulture),
                            ["attackMultiplier"] = preset.AttackMultiplier.ToString("0.##", CultureInfo.InvariantCulture),
                            ["damageTakenMultiplier"] = preset.DamageTakenMultiplier.ToString("0.##", CultureInfo.InvariantCulture),
                            ["maxStacks"] = preset.MaxStacks.ToString(CultureInfo.InvariantCulture),
                            ["stackPolicy"] = preset.StackPolicy
                        }
                    });
                }
            }
        }
        if (table.TableId.Equals("CraftingRecipes", StringComparison.OrdinalIgnoreCase))
        {
            ImGui.SameLine();
            if (ImGui.Button("+ Load Crafting Presets"))
            {
                foreach (var preset in GameSystemConfig.CreateBuiltinCraftingRecipes())
                {
                    if (table.Rows.Any(r => r.Id == preset.Id)) continue;
                    string ingText = string.Join(", ", preset.Ingredients.Select(g => $"{g.ItemId}:{g.Quantity}"));
                    table.Rows.Add(new DatabaseRow
                    {
                        Id = preset.Id,
                        Values = new Dictionary<string, string>
                        {
                            ["name"] = preset.Name,
                            ["category"] = preset.Category,
                            ["station"] = preset.Station,
                            ["resultItemId"] = preset.ResultItemId,
                            ["resultQuantity"] = preset.ResultQuantity.ToString(CultureInfo.InvariantCulture),
                            ["ingredients"] = ingText,
                            ["goldCost"] = preset.GoldCost.ToString(CultureInfo.InvariantCulture),
                            ["successRatePercent"] = preset.SuccessRatePercent.ToString(CultureInfo.InvariantCulture),
                            ["unlockedByDefault"] = preset.UnlockedByDefault ? "true" : "false",
                            ["description"] = preset.Description
                        }
                    });
                }
            }
        }
        if (table.TableId.Equals("EquipmentTemplates", StringComparison.OrdinalIgnoreCase))
        {
            ImGui.SameLine();
            if (ImGui.Button("+ Load Equipment Presets (MU/Lineage/DNF)"))
            {
                foreach (var preset in GameSystemConfig.CreateBuiltinEquipmentTemplates())
                {
                    if (table.Rows.Any(r => r.Id == preset.Id)) continue;
                    string rangesText = string.Join(", ", preset.AttrRanges.Select(r => $"{r.Stat}:{r.Min:0.##}-{r.Max:0.##}"));
                    table.Rows.Add(new DatabaseRow
                    {
                        Id = preset.Id,
                        Values = new Dictionary<string, string>
                        {
                            ["name"] = preset.Name,
                            ["slot"] = preset.Slot,
                            ["ruleset"] = preset.Ruleset,
                            ["rarity"] = preset.Rarity,
                            ["gradePercentMin"] = preset.GradePercentMin.ToString(CultureInfo.InvariantCulture),
                            ["gradePercentMax"] = preset.GradePercentMax.ToString(CultureInfo.InvariantCulture),
                            ["attrRangesJson"] = rangesText,
                            ["affixMinCount"] = preset.AffixMinCount.ToString(CultureInfo.InvariantCulture),
                            ["affixMaxCount"] = preset.AffixMaxCount.ToString(CultureInfo.InvariantCulture),
                            ["maxEnchant"] = preset.EnchantRule.MaxEnchant.ToString(CultureInfo.InvariantCulture),
                            ["safeLimit"] = preset.EnchantRule.SafeLimit.ToString(CultureInfo.InvariantCulture),
                            ["curveType"] = preset.EnchantRule.CurveType,
                            ["growthPercentPerLevel"] = preset.EnchantRule.GrowthPercentPerLevel.ToString("0.##", CultureInfo.InvariantCulture),
                            ["failPenalty"] = preset.EnchantRule.FailPenalty,
                            ["description"] = preset.Description ?? string.Empty
                        }
                    });
                }
            }
        }

        ImGui.Separator();

        // Split Layout: Left = Row List, Right = Rich Field Inspector
        ImGui.Columns(2, "RichDbCols", true);
        ImGui.SetColumnWidth(0, 230);

        ImGui.TextDisabled($"ROWS ({table.Rows.Count})");
        for (int r = 0; r < table.Rows.Count; r++)
        {
            var row = table.Rows[r];
            string displayName = row.Values.TryGetValue("name", out var n) && !string.IsNullOrEmpty(n) ? n : row.Id;
            if (ImGui.Selectable($"{displayName} ({row.Id})##row_{r}", _selectedRowIdx == r))
                _selectedRowIdx = r;
        }

        ImGui.NextColumn();
        if (table.Rows.Count > 0)
        {
            var activeRow = table.Rows[Math.Clamp(_selectedRowIdx, 0, table.Rows.Count - 1)];
            ImGui.Text($"Record ID: {activeRow.Id}");
            ImGui.Separator();

            ImGui.BeginChild("FieldEditorScroll");
            foreach (var col in table.Schema)
            {
                string val = activeRow.Values.TryGetValue(col.FieldKey, out var v) ? v : col.DefaultValue;
                if (DrawFieldEditor(col, ref val, db, resources, activeRow.Id, audio))
                {
                    activeRow.Values[col.FieldKey] = val;
                }
                ImGui.Spacing();
            }
            ImGui.EndChild();
        }
        ImGui.Columns(1);
        ImGui.End();
    }

    public bool DrawFieldEditor(
        DatabaseFieldSchema schema,
        ref string rawValue,
        CustomDatabaseData db,
        ResourceManagerWindow resources,
        string rowScopeId,
        AudioManager? audio = null)
    {
        bool changed = false;
        string idSuffix = $"##{rowScopeId}_{schema.FieldKey}";
        ImGui.Text($"{schema.Label} [{schema.Type}]");

        switch (schema.Type)
        {
            case "Int":
                int iVal = int.TryParse(rawValue, out var pi) ? pi : 0;
                if (ImGui.InputInt(idSuffix, ref iVal))
                {
                    rawValue = iVal.ToString(CultureInfo.InvariantCulture);
                    changed = true;
                }
                break;

            case "Float":
                float fVal = float.TryParse(rawValue, NumberStyles.Float, CultureInfo.InvariantCulture, out var pf) ? pf : 0f;
                if (ImGui.InputFloat(idSuffix, ref fVal))
                {
                    rawValue = fVal.ToString("0.###", CultureInfo.InvariantCulture);
                    changed = true;
                }
                break;

            case "MultilineText":
                string mVal = rawValue;
                if (ImGui.InputTextMultiline(idSuffix, ref mVal, 1024, new Vector2(-1, 68)))
                {
                    rawValue = mVal;
                    changed = true;
                }
                break;

            case "Bool":
            case "Boolean":
                bool bVal = rawValue.Equals("true", StringComparison.OrdinalIgnoreCase);
                if (ImGui.Checkbox($"Enabled{idSuffix}", ref bVal))
                {
                    rawValue = bVal ? "true" : "false";
                    changed = true;
                }
                break;

            case "Enum":
                if (schema.Options.Count > 0)
                {
                    int optIdx = Math.Max(0, schema.Options.IndexOf(rawValue));
                    string[] opts = schema.Options.ToArray();
                    if (ImGui.Combo(idSuffix, ref optIdx, opts, opts.Length))
                    {
                        rawValue = opts[optIdx];
                        changed = true;
                    }
                }
                else
                {
                    string eVal = rawValue;
                    if (ImGui.InputText(idSuffix, ref eVal, 64))
                    {
                        rawValue = eVal;
                        changed = true;
                    }
                }
                break;

            case "Color":
                var rgba = ParseHexRgba(rawValue);
                if (ImGui.ColorEdit4(idSuffix, ref rgba))
                {
                    rawValue = ToHexRgba(rgba);
                    changed = true;
                }
                break;

            case "IconRef":
                var iconObj = TryDeserialize(rawValue, new IconRefValue());
                int cols = 8;
                int c = iconObj.Index % cols;
                int r = iconObj.Index / cols;
                rlImGui.ImageRect(resources.IconSetTexture, 32, 32, new Rectangle(c * 32, r * 32, 32, 32));
                ImGui.SameLine();
                if (ImGui.Button($"Pick Icon (#{iconObj.Index}){idSuffix}"))
                    ImGui.OpenPopup($"IconPick_{rowScopeId}_{schema.FieldKey}");

                int pickedIdx = iconObj.Index;
                if (resources.DrawIconPickerPopup($"IconPick_{rowScopeId}_{schema.FieldKey}", ref pickedIdx))
                {
                    iconObj.Index = pickedIdx;
                    rawValue = JsonSerializer.Serialize(iconObj, JsonStorage.Options);
                    changed = true;
                }
                break;

            case "SpriteRef":
                var clips = resources.SpriteMeta.Clips;
                if (ImGui.BeginCombo(idSuffix, string.IsNullOrEmpty(rawValue) ? "(None)" : rawValue))
                {
                    foreach (var clip in clips)
                    {
                        bool sel = clip.ClipId == rawValue;
                        if (ImGui.Selectable($"{clip.Name} ({clip.ClipId})", sel))
                        {
                            rawValue = clip.ClipId;
                            changed = true;
                        }
                    }
                    ImGui.EndCombo();
                }
                break;

            case "AudioRef":
                string aPath = rawValue;
                ImGui.SetNextItemWidth(260);
                if (ImGui.InputText(idSuffix, ref aPath, 128))
                {
                    rawValue = aPath;
                    changed = true;
                }
                ImGui.SameLine();
                if (ImGui.Button($"Test Play##aud_{rowScopeId}_{schema.FieldKey}"))
                {
                    bool played = audio?.PlaySe(rawValue) ?? false;
                    _lastFormulaPreview = played
                        ? $"Playing audio: {rawValue}"
                        : $"Audio file not found or device unavailable: {rawValue}";
                }
                break;

            case "TableRef":
                var refTable = db.Tables.FirstOrDefault(t => t.TableId == schema.ReferenceTable);
                string preview = rawValue;
                if (refTable != null)
                {
                    var match = refTable.Rows.FirstOrDefault(rw => rw.Id == rawValue);
                    if (match != null && match.Values.TryGetValue("name", out var rName))
                        preview = $"{rName} ({rawValue})";
                }
                if (ImGui.BeginCombo(idSuffix, preview))
                {
                    if (refTable != null)
                    {
                        foreach (var refRow in refTable.Rows)
                        {
                            string lbl = refRow.Values.TryGetValue("name", out var rn) ? $"{rn} ({refRow.Id})" : refRow.Id;
                            if (ImGui.Selectable(lbl, refRow.Id == rawValue))
                            {
                                rawValue = refRow.Id;
                                changed = true;
                            }
                        }
                    }
                    ImGui.EndCombo();
                }
                break;

            case "Array":
                var items = TryDeserialize(rawValue, new List<string>());
                for (int i = 0; i < items.Count; i++)
                {
                    string itemVal = items[i];
                    ImGui.SetNextItemWidth(240);
                    if (ImGui.InputText($"##arr_{rowScopeId}_{schema.FieldKey}_{i}", ref itemVal, 64))
                    {
                        items[i] = itemVal;
                        rawValue = JsonSerializer.Serialize(items, JsonStorage.Options);
                        changed = true;
                    }
                    ImGui.SameLine();
                    if (ImGui.Button($"-##rem_{rowScopeId}_{schema.FieldKey}_{i}"))
                    {
                        items.RemoveAt(i);
                        rawValue = JsonSerializer.Serialize(items, JsonStorage.Options);
                        changed = true;
                        break;
                    }
                }
                ImGui.SetNextItemWidth(180);
                ImGui.InputText($"##addarr_{rowScopeId}_{schema.FieldKey}", ref _newArrayElement, 64);
                ImGui.SameLine();
                if (ImGui.Button($"+ Add Item##btnarr_{rowScopeId}_{schema.FieldKey}") && !string.IsNullOrWhiteSpace(_newArrayElement))
                {
                    items.Add(_newArrayElement.Trim());
                    _newArrayElement = string.Empty;
                    rawValue = JsonSerializer.Serialize(items, JsonStorage.Options);
                    changed = true;
                }
                break;

            case "StatCurve":
                var curve = TryDeserialize(rawValue, new StatCurveValue());
                float baseV = curve.BaseVal, growth = curve.Growth, exp = curve.Exponent;
                if (ImGui.SliderFloat($"Base##{schema.FieldKey}", ref baseV, 1f, 500f)) { curve.BaseVal = baseV; changed = true; }
                if (ImGui.SliderFloat($"Growth##{schema.FieldKey}", ref growth, 0f, 100f)) { curve.Growth = growth; changed = true; }
                if (ImGui.SliderFloat($"Exponent##{schema.FieldKey}", ref exp, 0.5f, 2.2f)) { curve.Exponent = exp; changed = true; }

                float[] samples = new float[99];
                for (int lv = 1; lv <= 99; lv++) samples[lv - 1] = curve.Evaluate(lv);
                ImGui.PlotLines(
                    $"Lv1={samples[0]:0} -> Lv99={samples[98]:0}##plot_{schema.FieldKey}",
                    ref samples[0],
                    samples.Length,
                    0,
                    "Growth Curve (Lv 1 - 99)",
                    0f,
                    MathF.Max(100f, samples[98] * 1.1f),
                    new Vector2(-1, 80));

                if (changed)
                    rawValue = JsonSerializer.Serialize(curve, JsonStorage.Options);
                break;

            case "Formula":
                string expr = rawValue;
                if (ImGui.InputText(idSuffix, ref expr, 256))
                {
                    rawValue = expr;
                    changed = true;
                }
                double testResult = EvaluateFormula(rawValue, atk: 25, def: 10, mat: 18);
                ImGui.TextDisabled($"Sample Eval (a.atk=25, b.def=10, a.mat=18) => {testResult:0.##}");
                break;

            default:
                string sVal = rawValue;
                if (ImGui.InputText(idSuffix, ref sVal, 256))
                {
                    rawValue = sVal;
                    changed = true;
                }
                break;
        }

        if (!string.IsNullOrEmpty(_lastFormulaPreview))
            ImGui.TextDisabled(_lastFormulaPreview);

        return changed;
    }

    public static double EvaluateFormula(string formula, double atk, double def, double mat)
    {
        return EvaluateFormula(formula, new Dictionary<string, double>
        {
            ["a.atk"] = atk,
            ["b.def"] = def,
            ["a.mat"] = mat
        });
    }

    public static double EvaluateFormula(string formula, IReadOnlyDictionary<string, double> vars)
    {
        if (string.IsNullOrWhiteSpace(formula)) return 0;
        try
        {
            int pos = 0;
            return ParseExpr(formula, ref pos, vars);
        }
        catch
        {
            return 0;
        }
    }

    private static double ParseExpr(string s, ref int pos, IReadOnlyDictionary<string, double> vars)
    {
        double val = ParseTerm(s, ref pos, vars);
        while (pos < s.Length)
        {
            SkipWs(s, ref pos);
            if (pos >= s.Length) break;
            char op = s[pos];
            if (op != '+' && op != '-') break;
            pos++;
            double rhs = ParseTerm(s, ref pos, vars);
            val = op == '+' ? val + rhs : val - rhs;
        }
        return val;
    }

    private static double ParseTerm(string s, ref int pos, IReadOnlyDictionary<string, double> vars)
    {
        double val = ParseFactor(s, ref pos, vars);
        while (pos < s.Length)
        {
            SkipWs(s, ref pos);
            if (pos >= s.Length) break;
            char op = s[pos];
            if (op != '*' && op != '/' && op != '%') break;
            pos++;
            double rhs = ParseFactor(s, ref pos, vars);
            val = op == '*' ? val * rhs : op == '%' ? (Math.Abs(rhs) < 1e-6 ? 0 : val % rhs) : (Math.Abs(rhs) < 1e-6 ? 0 : val / rhs);
        }
        return val;
    }

    private static double ParseFactor(string s, ref int pos, IReadOnlyDictionary<string, double> vars)
    {
        SkipWs(s, ref pos);
        if (pos < s.Length && s[pos] == '(')
        {
            pos++;
            double inner = ParseExpr(s, ref pos, vars);
            SkipWs(s, ref pos);
            if (pos < s.Length && s[pos] == ')') pos++;
            return inner;
        }
        if (pos < s.Length && s[pos] == '-')
        {
            pos++;
            return -ParseFactor(s, ref pos, vars);
        }
        if (pos < s.Length && (char.IsLetter(s[pos]) || s[pos] == '_'))
        {
            int idStart = pos;
            while (pos < s.Length && (char.IsLetterOrDigit(s[pos]) || s[pos] == '_' || s[pos] == '.')) pos++;
            string ident = s[idStart..pos];
            SkipWs(s, ref pos);
            if (pos < s.Length && s[pos] == '(')
            {
                pos++;
                var args = new List<double>();
                SkipWs(s, ref pos);
                if (pos < s.Length && s[pos] != ')')
                {
                    args.Add(ParseExpr(s, ref pos, vars));
                    while (true)
                    {
                        SkipWs(s, ref pos);
                        if (pos < s.Length && s[pos] == ',')
                        {
                            pos++;
                            args.Add(ParseExpr(s, ref pos, vars));
                        }
                        else break;
                    }
                }
                SkipWs(s, ref pos);
                if (pos < s.Length && s[pos] == ')') pos++;
                return ident.ToLowerInvariant() switch
                {
                    "min" => args.Count > 0 ? args.Min() : 0,
                    "max" => args.Count > 0 ? args.Max() : 0,
                    "clamp" => Math.Clamp(args.ElementAtOrDefault(0), args.ElementAtOrDefault(1), args.Count > 2 ? args[2] : 100),
                    "round" => Math.Round(args.ElementAtOrDefault(0)),
                    "floor" => Math.Floor(args.ElementAtOrDefault(0)),
                    "ceil" => Math.Ceiling(args.ElementAtOrDefault(0)),
                    "abs" => Math.Abs(args.ElementAtOrDefault(0)),
                    "sqrt" => Math.Sqrt(Math.Max(0, args.ElementAtOrDefault(0))),
                    "pow" => Math.Pow(args.ElementAtOrDefault(0), args.Count > 1 ? args[1] : 1),
                    _ => 0
                };
            }
            return vars.TryGetValue(ident, out var v) ? v : 0;
        }
        int start = pos;
        while (pos < s.Length && (char.IsDigit(s[pos]) || s[pos] == '.')) pos++;
        return double.TryParse(s[start..pos], NumberStyles.Float, CultureInfo.InvariantCulture, out var num) ? num : 0;
    }

    private static void SkipWs(string s, ref int pos)
    {
        while (pos < s.Length && char.IsWhiteSpace(s[pos])) pos++;
    }

    private static T TryDeserialize<T>(string json, T fallback)
    {
        try
        {
            return JsonSerializer.Deserialize<T>(json, JsonStorage.Options) ?? fallback;
        }
        catch
        {
            return fallback;
        }
    }

    private static Vector4 ParseHexRgba(string hex)
    {
        string clean = hex.TrimStart('#');
        if (clean.Length < 6) return new Vector4(1, 1, 1, 1);
        byte r = Convert.ToByte(clean[..2], 16);
        byte g = Convert.ToByte(clean[2..4], 16);
        byte b = Convert.ToByte(clean[4..6], 16);
        byte a = clean.Length >= 8 ? Convert.ToByte(clean[6..8], 16) : (byte)255;
        return new Vector4(r / 255f, g / 255f, b / 255f, a / 255f);
    }

    private static string ToHexRgba(Vector4 col) =>
        $"#{(byte)(col.X * 255):x2}{(byte)(col.Y * 255):x2}{(byte)(col.Z * 255):x2}{(byte)(col.W * 255):x2}";

    private static string GetDefaultForType(string type) => type switch
    {
        "Int" => "0",
        "Float" => "0.0",
        "Bool" => "false",
        "Color" => "#ffffffff",
        "IconRef" => "{\"sheet\":\"assets/icons/iconset.png\",\"index\":0}",
        "Array" => "[]",
        "StatCurve" => "{\"baseVal\":80,\"growth\":15,\"exponent\":1.2}",
        "Formula" => "a.atk * 2",
        _ => ""
    };
}
