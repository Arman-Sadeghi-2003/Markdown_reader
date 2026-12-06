using System.IO;

namespace MarkdownReader;

internal static class DocumentImages
{
	// Bound the size of the image and its base64 WebView message.
	private const int MaxImageBytes = 16 * 1024 * 1024;
	private static readonly Dictionary<string, string> ImageTypes = new(StringComparer.OrdinalIgnoreCase)
	{
		[".png"] = "image/png",
		[".jpg"] = "image/jpeg",
		[".jpeg"] = "image/jpeg",
		[".gif"] = "image/gif",
		[".webp"] = "image/webp",
		[".svg"] = "image/svg+xml",
		[".avif"] = "image/avif",
		[".bmp"] = "image/bmp"
	};

	internal static async Task<string?> ReadDataUrlAsync(string documentPath, string reference)
	{
		try
		{
			// Decode once, then validate individual path segments before opening
			// anything. Query strings and fragments are URL metadata.
			var suffix = reference.IndexOfAny(['?', '#']);
			var path = Uri.UnescapeDataString(suffix < 0 ? reference : reference[..suffix]);
			var parts = path.Split('/');
			var invalid = Path.GetInvalidFileNameChars();
			if (parts.Any(part => part.Length == 0 || part == ".." ||
				part.IndexOfAny(invalid) >= 0 ||
				(part != "." && (part.EndsWith('.') || part.EndsWith(' ')))))
				return null;

			if (!ImageTypes.TryGetValue(Path.GetExtension(parts[^1]), out var mime))
				return null;

			var filePath = Path.GetDirectoryName(Path.GetFullPath(documentPath))!;
			for (var i = 0; i < parts.Length; i++)
			{
				if (parts[i] == ".") continue;
				filePath = Path.Combine(filePath, parts[i]);
				var attributes = File.GetAttributes(filePath);
				var isDirectory = (attributes & FileAttributes.Directory) != 0;
				if ((attributes & (FileAttributes.ReparsePoint | FileAttributes.Device)) != 0 ||
					isDirectory != (i < parts.Length - 1))
					return null;
			}

			await using var image = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read,
				bufferSize: 4096, useAsync: true);
			if (image.Length is <= 0 or > MaxImageBytes) return null;

			var bytes = new byte[(int)image.Length];
			await image.ReadExactlyAsync(bytes);
			return $"data:{mime};base64,{Convert.ToBase64String(bytes)}";
		}
		catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException or FormatException)
		{
			return null;
		}
	}
}
