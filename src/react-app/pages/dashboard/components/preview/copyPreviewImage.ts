function renderImageElementToPngBlob(image: HTMLImageElement): Promise<Blob> {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) {
    throw new Error("图片尚未加载完成");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("无法初始化画布来复制图片");
  }

  context.drawImage(image, 0, 0, width, height);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
        return;
      }

      reject(new Error("图片转换失败，无法复制"));
    }, "image/png");
  });
}

export async function copyImageElementToClipboard(image: HTMLImageElement): Promise<void> {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.clipboard?.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    throw new Error("当前浏览器不支持复制图片到剪贴板");
  }

  const pngBlobPromise = renderImageElementToPngBlob(image);
  await navigator.clipboard.write([
    new ClipboardItem({
      "image/png": pngBlobPromise,
    }),
  ]);
}
