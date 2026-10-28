/**
 * Browser-only image chooser validates PNG/JPEG size/dimensions and converts the
 * selection to bounded PNG base64 for the immutable course-image upload endpoint.
 */
// Native bundles never import DOM image/file APIs.
export async function chooseAdminImage(): Promise<string | null> {
  const file = await new Promise<File | null>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
  if (!file) return null;
  if (
    !["image/png", "image/jpeg"].includes(file.type) ||
    file.size > 3 * 1024 * 1024
  )
    throw new Error("invalid_image");
  // Decode before allocating the conversion canvas so dimensions/pixel count
  // can be bounded. The finally block releases the temporary browser object URL.
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("invalid_image"));
      element.src = url;
    });
    if (
      image.width < 1 ||
      image.height < 1 ||
      image.width > 4096 ||
      image.height > 4096 ||
      image.width * image.height > 16_000_000
    )
      throw new Error("invalid_image");
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("invalid_image");
    context.drawImage(image, 0, 0);
    // Normalize accepted JPEG/PNG input to the renderer's PNG asset contract,
    // then enforce the decoded upload-size limit again after conversion.
    const dataUrl = canvas.toDataURL("image/png");
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    if ((base64.length * 3) / 4 > 3 * 1024 * 1024)
      throw new Error("invalid_image");
    return base64;
  } finally {
    URL.revokeObjectURL(url);
  }
}
