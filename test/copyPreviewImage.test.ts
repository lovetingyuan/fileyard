import { afterEach, describe, expect, it, vi } from "vitest";
import { copyImageElementToClipboard } from "../src/react-app/pages/dashboard/components/preview/copyPreviewImage";

type MockClipboardItemEntry = Record<string, Blob | PromiseLike<Blob>>;

class MockClipboardItem {
  readonly items: MockClipboardItemEntry;

  constructor(items: MockClipboardItemEntry) {
    this.items = items;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("copyImageElementToClipboard", () => {
  it("renders the image to PNG and writes it to the clipboard", async () => {
    const pngBlob = new Blob(["png-bytes"], { type: "image/png" });
    const drawImage = vi.fn();
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ drawImage })),
      toBlob: vi.fn((callback: BlobCallback, type?: string) => {
        expect(type).toBe("image/png");
        callback(pngBlob);
      }),
    };
    const write = vi.fn(async (items: MockClipboardItem[]) => {
      expect(items).toHaveLength(1);
      const writtenBlob = await items[0].items["image/png"];
      expect(writtenBlob).toBe(pngBlob);
    });

    vi.stubGlobal("document", {
      createElement: vi.fn((tagName: string) => {
        expect(tagName).toBe("canvas");
        return canvas;
      }),
    });
    vi.stubGlobal("ClipboardItem", MockClipboardItem);
    vi.stubGlobal("navigator", { clipboard: { write } });

    const image = { naturalWidth: 640, naturalHeight: 480 } as HTMLImageElement;
    await copyImageElementToClipboard(image);

    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(480);
    expect(drawImage).toHaveBeenCalledWith(image, 0, 0, 640, 480);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("throws when clipboard image write API is unavailable", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("ClipboardItem", undefined);

    const image = { naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement;
    await expect(copyImageElementToClipboard(image)).rejects.toThrow(
      "当前浏览器不支持复制图片到剪贴板",
    );
  });

  it("throws when image dimensions are not available", async () => {
    const write = vi.fn();
    vi.stubGlobal("ClipboardItem", MockClipboardItem);
    vi.stubGlobal("navigator", { clipboard: { write } });

    const image = { naturalWidth: 0, naturalHeight: 0, width: 0, height: 0 } as HTMLImageElement;
    await expect(copyImageElementToClipboard(image)).rejects.toThrow("图片尚未加载完成");
    expect(write).not.toHaveBeenCalled();
  });

  it("rejects when canvas fails to encode PNG blob", async () => {
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ drawImage: vi.fn() })),
      toBlob: vi.fn((callback: BlobCallback) => callback(null)),
    };
    const write = vi.fn(async (items: MockClipboardItem[]) => {
      await items[0].items["image/png"];
    });

    vi.stubGlobal("document", { createElement: vi.fn(() => canvas) });
    vi.stubGlobal("ClipboardItem", MockClipboardItem);
    vi.stubGlobal("navigator", { clipboard: { write } });

    const image = { naturalWidth: 320, naturalHeight: 240 } as HTMLImageElement;
    await expect(copyImageElementToClipboard(image)).rejects.toThrow("图片转换失败，无法复制");
  });
});
