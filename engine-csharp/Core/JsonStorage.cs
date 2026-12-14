using System.Text.Json;
using System.Text.Json.Serialization;
using MakerForge2D.Models;

namespace MakerForge2D.Core;

public static class JsonStorage
{
    public static readonly JsonSerializerOptions Options = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public static T LoadOrCreate<T>(string path, Func<T> fallbackFactory)
    {
        if (File.Exists(path))
        {
            var info = new FileInfo(path);
            if (info.Length <= SecurityGuard.MaxJsonFileBytes)
            {
                var json = File.ReadAllText(path);
                var parsed = JsonSerializer.Deserialize<T>(json, Options);
                if (parsed != null) return parsed;
            }
        }
        var created = fallbackFactory();
        Save(path, created);
        return created;
    }

    public static void Save<T>(string path, T data)
    {
        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir))
            Directory.CreateDirectory(dir);

        var json = JsonSerializer.Serialize(data, Options);
        File.WriteAllText(path, json);
    }

    public static JsonElement ToJsonElement(object value) =>
        JsonSerializer.SerializeToElement(value, Options);
}
