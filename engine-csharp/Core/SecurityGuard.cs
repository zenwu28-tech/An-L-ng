using System.Reflection;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace MakerForge2D.Core;

/// <summary>
/// Central security boundary for file confinement, SHA-256 trust verification,
/// Roslyn AST plugin static analysis, restricted assembly allowlisting, and recursion/loop caps.
/// </summary>
public static class SecurityGuard
{
    public const int MaxCallStackDepth = 32;
    public const int MaxImmediateLoopIterations = 1000;
    public const int MaxJsonCacheEntries = 128;
    public const long MaxJsonFileBytes = 2 * 1024 * 1024; // 2 MB cap per JSON script

    private static readonly HashSet<string> AllowedPluginUsingNamespaces = new(StringComparer.Ordinal)
    {
        "System",
        "System.Collections",
        "System.Collections.Generic",
        "System.Globalization",
        "System.Linq",
        "System.Math",
        "System.Numerics",
        "System.Text",
        "ImGuiNET",
        "Raylib_cs",
        "MakerForge2D.Core",
        "MakerForge2D.Models",
        "MakerForge2D.Plugins"
    };

    private static readonly HashSet<string> ForbiddenTypeOrMemberIdentifiers = new(StringComparer.Ordinal)
    {
        "Process",
        "ProcessStartInfo",
        "AppDomain",
        "Assembly",
        "AssemblyLoadContext",
        "Marshal",
        "Environment",
        "File",
        "Directory",
        "FileInfo",
        "DirectoryInfo",
        "FileStream",
        "StreamReader",
        "StreamWriter",
        "HttpClient",
        "WebClient",
        "WebRequest",
        "Socket",
        "TcpClient",
        "TcpListener",
        "UdpClient",
        "Activator",
        "DynamicMethod",
        "MethodInfo",
        "FieldInfo",
        "PropertyInfo",
        "ConstructorInfo",
        "Registry",
        "PowerShell",
        "Unsafe",
        "NativeLibrary"
    };

    private static readonly HashSet<string> ForbiddenAttributeNames = new(StringComparer.Ordinal)
    {
        "DllImport",
        "DllImportAttribute",
        "LibraryImport",
        "LibraryImportAttribute",
        "UnmanagedFunctionPointer",
        "UnmanagedFunctionPointerAttribute",
        "SuppressUnmanagedCodeSecurity",
        "SuppressUnmanagedCodeSecurityAttribute"
    };

    private static readonly string[] ForbiddenQualifiedPrefixes =
    {
        "System.IO",
        "System.Net",
        "System.Diagnostics",
        "System.Reflection",
        "System.Runtime.InteropServices",
        "System.Runtime.Loader",
        "System.Runtime.CompilerServices.Unsafe",
        "System.Security",
        "System.Threading.Tasks.Parallel",
        "Microsoft.Win32",
        "Microsoft.CodeAnalysis"
    };

    private static readonly HashSet<string> SafePluginAssemblyNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "System.Private.CoreLib",
        "System.Runtime",
        "System.Collections",
        "System.Linq",
        "System.Globalization",
        "System.Numerics.Vectors",
        "System.ObjectModel",
        "System.Memory",
        "System.Console",
        "netstandard",
        "Raylib-cs",
        "rlImgui-cs",
        "ImGui.NET",
        "MakerForge2D"
    };

    /// <summary>
    /// Computes lowercase hex SHA-256 digest for a plugin .cs or .dll file.
    /// </summary>
    public static string ComputeFileSha256(string filePath)
    {
        if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath))
            return string.Empty;

        using var stream = File.OpenRead(filePath);
        byte[] hash = SHA256.HashData(stream);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    /// <summary>
    /// Resolves a relative path strictly inside rootDirectory, blocking traversal (../), UNC paths, or escaped symlinks.
    /// </summary>
    public static bool TryResolveSafePath(
        string rootDirectory,
        string relativePath,
        out string fullResolvedPath,
        string? requiredExtension = null)
    {
        fullResolvedPath = string.Empty;
        if (string.IsNullOrWhiteSpace(rootDirectory) || string.IsNullOrWhiteSpace(relativePath))
            return false;

        string cleanRel = relativePath.Trim().Replace('/', Path.DirectorySeparatorChar);
        if (Path.IsPathRooted(cleanRel))
            return false;

        string rootFull = Path.GetFullPath(rootDirectory);
        string rootWithSep = rootFull.EndsWith(Path.DirectorySeparatorChar)
            ? rootFull
            : rootFull + Path.DirectorySeparatorChar;

        string candidate = Path.GetFullPath(Path.Combine(rootWithSep, cleanRel));
        if (!candidate.StartsWith(rootWithSep, StringComparison.OrdinalIgnoreCase))
            return false;

        if (!string.IsNullOrEmpty(requiredExtension) &&
            !candidate.EndsWith(requiredExtension, StringComparison.OrdinalIgnoreCase))
            return false;

        fullResolvedPath = candidate;
        return true;
    }

    /// <summary>
    /// Validates plugin C# source via Roslyn SyntaxTree AST walking (not simple string search).
    /// Blocks unsafe code, native P/Invoke attributes, arbitrary reflection, IO, networking, and process execution.
    /// </summary>
    public static bool ValidatePluginSource(string sourceCode, out string reason)
    {
        if (string.IsNullOrWhiteSpace(sourceCode))
        {
            reason = "Plugin source file is empty.";
            return false;
        }

        SyntaxTree tree = CSharpSyntaxTree.ParseText(sourceCode);
        var syntaxErrors = tree.GetDiagnostics().Where(d => d.Severity == DiagnosticSeverity.Error).ToList();
        if (syntaxErrors.Count > 0)
        {
            reason = $"Syntax error before AST security check: {syntaxErrors[0].GetMessage()}";
            return false;
        }

        var walker = new PluginAstSecurityWalker();
        walker.Visit(tree.GetRoot());
        if (walker.ViolationReason != null)
        {
            reason = walker.ViolationReason;
            return false;
        }

        reason = string.Empty;
        return true;
    }

    /// <summary>
    /// Returns only explicit safe MetadataReferences for compiling plugins (never exposes System.IO/System.Net/Diagnostics).
    /// </summary>
    public static List<MetadataReference> GetSafePluginMetadataReferences()
    {
        var refs = new List<MetadataReference>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (Assembly asm in AppDomain.CurrentDomain.GetAssemblies())
        {
            if (asm.IsDynamic || string.IsNullOrEmpty(asm.Location))
                continue;

            string? name = asm.GetName().Name;
            if (string.IsNullOrEmpty(name) || !SafePluginAssemblyNames.Contains(name))
                continue;

            if (seen.Add(asm.Location))
                refs.Add(MetadataReference.CreateFromFile(asm.Location));
        }

        return refs;
    }

    private sealed class PluginAstSecurityWalker : CSharpSyntaxWalker
    {
        public string? ViolationReason { get; private set; }

        private void Block(string msg)
        {
            ViolationReason ??= msg;
        }

        public override void VisitUsingDirective(UsingDirectiveSyntax node)
        {
            string ns = node.Name?.ToString() ?? string.Empty;
            if (!string.IsNullOrEmpty(ns) && !AllowedPluginUsingNamespaces.Contains(ns))
            {
                Block($"Blocked non-allowlisted using directive: '{ns}'.");
                return;
            }
            base.VisitUsingDirective(node);
        }

        public override void VisitUnsafeStatement(UnsafeStatementSyntax node)
        {
            Block("Blocked 'unsafe' statement block inside plugin.");
        }

        public override void VisitFixedStatement(FixedStatementSyntax node)
        {
            Block("Blocked 'fixed' pointer pinning statement inside plugin.");
        }

        public override void VisitPointerType(PointerTypeSyntax node)
        {
            Block($"Blocked unmanaged pointer type '{node}'.");
        }

        public override void VisitClassDeclaration(ClassDeclarationSyntax node)
        {
            if (node.Modifiers.Any(m => m.IsKind(SyntaxKind.UnsafeKeyword)))
            {
                Block($"Blocked 'unsafe' modifier on class '{node.Identifier.ValueText}'.");
                return;
            }
            base.VisitClassDeclaration(node);
        }

        public override void VisitStructDeclaration(StructDeclarationSyntax node)
        {
            if (node.Modifiers.Any(m => m.IsKind(SyntaxKind.UnsafeKeyword)))
            {
                Block($"Blocked 'unsafe' modifier on struct '{node.Identifier.ValueText}'.");
                return;
            }
            base.VisitStructDeclaration(node);
        }

        public override void VisitMethodDeclaration(MethodDeclarationSyntax node)
        {
            if (node.Modifiers.Any(m => m.IsKind(SyntaxKind.UnsafeKeyword) || m.IsKind(SyntaxKind.ExternKeyword)))
            {
                Block($"Blocked 'unsafe' or 'extern' modifier on method '{node.Identifier.ValueText}'.");
                return;
            }
            base.VisitMethodDeclaration(node);
        }

        public override void VisitAttribute(AttributeSyntax node)
        {
            string attrName = node.Name.ToString();
            string simpleName = attrName.Contains('.') ? attrName[(attrName.LastIndexOf('.') + 1)..] : attrName;
            if (ForbiddenAttributeNames.Contains(simpleName))
            {
                Block($"Blocked native/security attribute '[{attrName}]'.");
                return;
            }
            base.VisitAttribute(node);
        }

        public override void VisitQualifiedName(QualifiedNameSyntax node)
        {
            string full = node.ToString();
            foreach (var prefix in ForbiddenQualifiedPrefixes)
            {
                if (full.Equals(prefix, StringComparison.Ordinal) ||
                    full.StartsWith(prefix + ".", StringComparison.Ordinal))
                {
                    Block($"Blocked restricted namespace reference '{full}'.");
                    return;
                }
            }
            base.VisitQualifiedName(node);
        }

        public override void VisitMemberAccessExpression(MemberAccessExpressionSyntax node)
        {
            string full = node.ToString();
            foreach (var prefix in ForbiddenQualifiedPrefixes)
            {
                if (full.Equals(prefix, StringComparison.Ordinal) ||
                    full.StartsWith(prefix + ".", StringComparison.Ordinal))
                {
                    Block($"Blocked restricted API member access '{full}'.");
                    return;
                }
            }
            base.VisitMemberAccessExpression(node);
        }

        public override void VisitIdentifierName(IdentifierNameSyntax node)
        {
            string id = node.Identifier.ValueText;
            if (ForbiddenTypeOrMemberIdentifiers.Contains(id))
            {
                // Allow defining local/class symbol only when not referencing restricted runtime API
                if (node.Parent is not VariableDeclaratorSyntax && node.Parent is not ParameterSyntax)
                {
                    Block($"Blocked restricted API identifier '{id}' inside plugin.");
                    return;
                }
            }
            base.VisitIdentifierName(node);
        }
    }

    public static string SanitizeIdentifier(string input, string fallback = "entry")
    {
        if (string.IsNullOrWhiteSpace(input)) return fallback;
        string cleaned = Regex.Replace(input.Trim(), @"[^a-zA-Z0-9_\-]", "_");
        return string.IsNullOrEmpty(cleaned) ? fallback : cleaned;
    }

    public static string SanitizeProjectFolderName(string rawName, string fallback = "NewProject")
    {
        if (string.IsNullOrWhiteSpace(rawName)) return fallback;
        string cleaned = Regex.Replace(rawName.Trim(), @"[^a-zA-Z0-9_\-]", "_").Trim('_', '-');
        if (cleaned.Length > 64) cleaned = cleaned[..64];
        if (string.IsNullOrEmpty(cleaned) || cleaned == "." || cleaned == "..")
            return fallback;
        return cleaned;
    }

    /// <summary>
    /// Resolves a single-segment project folder name strictly inside projectsBaseDir.
    /// </summary>
    public static bool TryResolveProjectDirectory(
        string projectsBaseDir,
        string folderName,
        out string fullProjectDir)
    {
        fullProjectDir = string.Empty;
        if (string.IsNullOrWhiteSpace(projectsBaseDir) || string.IsNullOrWhiteSpace(folderName))
            return false;

        string trimmed = folderName.Trim();
        if (trimmed.Contains('/') || trimmed.Contains('\\') || trimmed == "." || trimmed == "..")
            return false;
        if (!Regex.IsMatch(trimmed, @"^[a-zA-Z0-9_\-]{1,64}$"))
            return false;

        string baseFull = Path.GetFullPath(projectsBaseDir);
        string baseWithSep = baseFull.EndsWith(Path.DirectorySeparatorChar)
            ? baseFull
            : baseFull + Path.DirectorySeparatorChar;

        string candidate = Path.GetFullPath(Path.Combine(baseWithSep, trimmed));
        if (!candidate.StartsWith(baseWithSep, StringComparison.OrdinalIgnoreCase))
            return false;

        fullProjectDir = candidate;
        return true;
    }
}
