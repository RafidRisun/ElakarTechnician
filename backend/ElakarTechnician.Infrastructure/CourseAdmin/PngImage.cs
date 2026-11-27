using System.Buffers.Binary;
using System.IO.Compression;
using System.Text;
using ElakarTechnician.Application.Common;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

// Validates uploaded course PNG bytes and dimensions without a platform image
// library. Checks cover chunk integrity and the expected decompressed scanline shape.
internal sealed record PngImage(byte[] Bytes, int Width, int Height)
{
    private const int MaxBytes = 3 * 1024 * 1024;
    private static ApiError Invalid() => new(400, "invalid_image");
    public static PngImage Decode(string? base64)
    {
        if (string.IsNullOrEmpty(base64) || base64.Length > 4 * ((MaxBytes + 2) / 3)) throw Invalid();
        byte[] bytes;
        try { bytes = Convert.FromBase64String(base64); } catch (FormatException) { throw Invalid(); }
        if (bytes.Length > MaxBytes || bytes.Length < 57 || !bytes.AsSpan(0, 8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 })) throw Invalid();
        int width = 0, height = 0, depth = 0, color = 0, interlace = 0;
        bool data = false, end = false, palette = false;
        using var compressed = new MemoryStream();
        // Walk length/type/data/CRC chunks inside the byte bounds. CRC detects damaged
        // chunks; header rules bound dimensions and reject unsupported PNG combinations.
        for (int offset = 8; offset < bytes.Length;)
        {
            if (bytes.Length - offset < 12) throw Invalid();
            var size = BinaryPrimitives.ReadUInt32BigEndian(bytes.AsSpan(offset, 4));
            if (size > MaxBytes || size > bytes.Length - offset - 12) throw Invalid();
            int length = (int)size;
            var type = Encoding.ASCII.GetString(bytes, offset + 4, 4);
            var payload = bytes.AsSpan(offset + 8, length);
            if (Crc(bytes.AsSpan(offset + 4, length + 4)) != BinaryPrimitives.ReadUInt32BigEndian(bytes.AsSpan(offset + 8 + length, 4))) throw Invalid();
            if (offset == 8 && type != "IHDR") throw Invalid();
            switch (type)
            {
                case "IHDR":
                    if (width != 0 || length != 13) throw Invalid();
                    var w = BinaryPrimitives.ReadUInt32BigEndian(payload[..4]);
                    var h = BinaryPrimitives.ReadUInt32BigEndian(payload.Slice(4, 4));
                    if (w is 0 or > 8192 || h is 0 or > 8192 || (long)w * h > 16 * 1024 * 1024) throw Invalid();
                    width = (int)w;
                    height = (int)h;
                    depth = payload[8];
                    color = payload[9];
                    interlace = payload[12];
                    if (payload[10] != 0 || payload[11] != 0 || interlace > 1 || !ValidDepth(color, depth)) throw Invalid();
                    break;
                case "PLTE":
                    if (data || palette || length is 0 or > 768 || length % 3 != 0) throw Invalid();
                    palette = true;
                    break;
                case "IDAT":
                    if (end || width == 0 || color == 3 && !palette) throw Invalid();
                    data = true;
                    compressed.Write(payload);
                    break;
                case "IEND":
                    if (!data || length != 0 || offset + 12 != bytes.Length) throw Invalid();
                    end = true;
                    break;
                default:
                    // Unknown critical chunks are not a supported PNG format.
                    if (type[0] is >= 'A' and <= 'Z') throw Invalid();
                    break;
            }
            offset += length + 12;
        }
        if (!end || compressed.Length == 0) throw Invalid();
        compressed.Position = 0;
        // The allowed color/depth pair determines the exact bytes in each scanline.
        // Read only that bounded amount instead of expanding arbitrary compressed data.
        int channels = color switch { 0 => 1, 2 => 3, 3 => 1, 4 => 2, 6 => 4, _ => 0 };
        try
        {
            using var zlib = new ZLibStream(compressed, CompressionMode.Decompress);
            byte[] row = new byte[8192 * 8];
            // Each PNG row starts with a filter byte followed by its packed pixel bytes.
            // Validate row lengths and filter values; rendering/reconstructing pixels is unnecessary.
            void Pass(int passWidth, int passHeight)
            {
                if (passWidth == 0 || passHeight == 0) return;
                int count = (passWidth * channels * depth + 7) / 8;
                for (int y = 0; y < passHeight; y++)
                {
                    int filter = zlib.ReadByte();
                    if (filter is < 0 or > 4) throw Invalid();
                    int remaining = count;
                    while (remaining > 0)
                    {
                        int n = zlib.Read(row, 0, Math.Min(remaining, row.Length));
                        if (n == 0) throw Invalid();
                        remaining -= n;
                    }
                }
            }
            if (interlace == 0) Pass(width, height);
            else
            {
                // Interlaced PNGs store seven Adam7 passes with different starting offsets
                // and strides. Each pass has its own row dimensions and filter bytes.
                int[] x = [0, 4, 0, 2, 0, 1, 0], y = [0, 0, 4, 0, 2, 0, 1], dx = [8, 8, 4, 4, 2, 2, 1], dy = [8, 8, 8, 4, 4, 2, 2];
                for (int i = 0; i < 7; i++) Pass(Math.Max(0, (width - x[i] + dx[i] - 1) / dx[i]), Math.Max(0, (height - y[i] + dy[i] - 1) / dy[i]));
            }
            if (zlib.ReadByte() != -1) throw Invalid();
        }
        catch (InvalidDataException) { throw Invalid(); }
        return new(bytes, width, height);
    }
    private static bool ValidDepth(int color, int depth) => color switch
    {
        0 => depth is 1 or 2 or 4 or 8 or 16,
        2 or 4 or 6 => depth is 8 or 16,
        3 => depth is 1 or 2 or 4 or 8,
        _ => false
    };
    // PNG's CRC covers each chunk's type and payload, excluding its length and
    // stored CRC. This verifies file integrity rather than cryptographic authenticity.
    private static uint Crc(ReadOnlySpan<byte> data)
    {
        uint crc = 0xffffffff;
        foreach (byte b in data)
        {
            crc ^= b;
            for (int i = 0; i < 8; i++) crc = (crc & 1) == 0 ? crc >> 1 : (crc >> 1) ^ 0xedb88320;
        }
        return crc ^ 0xffffffff;
    }
}
