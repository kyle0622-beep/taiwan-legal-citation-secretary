import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CitationGenerator from "../src/components/citation-generator";

describe("CitationGenerator", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("submits text to the API and renders the output", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({
        output:
          "【註解類型】\n中文書籍\n\n【註解】\n吳庚，行政法之理論與實用，頁234-236，自版，2005年修訂9版。\n\n【參考資料資訊】\n- 作者：吳庚\n\n【缺漏欄位】\n無",
        provider: "openai",
        model: "gpt-5.4-mini",
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<CitationGenerator />);
    await user.type(screen.getByLabelText("Provider API key"), "sk-user-test");
    await user.type(screen.getByLabelText("書目資訊輸入"), "吳庚 p234-236");
    await user.click(screen.getByRole("button", { name: "產生引註" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/citations",
        expect.objectContaining({ method: "POST" })
      );
    });

    const init = fetchMock.mock.calls[0]?.[1];
    if (!init) throw new Error("fetch init missing");
    const body = JSON.parse(String(init.body)) as {
      provider: string;
      providerApiKey: string;
    };
    expect(body.provider).toBe("openai");
    expect(body.providerApiKey).toBe("sk-user-test");
    expect(await screen.findByText(/吳庚，行政法之理論與實用/)).toBeVisible();
  });

  it("shows URL detection and copies only the citation block", async () => {
    const user = userEvent.setup();
    const clipboardWrite = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          output:
            "【註解類型】\n中文網路文章\n\n【註解】\n網站名稱，https://example.com（最後瀏覽日：2026年6月1日）。\n\n【參考資料資訊】\n- 網址：https://example.com\n\n【缺漏欄位】\n無",
        })
      )
    );

    render(<CitationGenerator />);
    await user.type(screen.getByLabelText("Provider API key"), "sk-user-test");
    await user.type(screen.getByLabelText("書目資訊輸入"), "https://example.com");
    expect(screen.getByText("偵測到 1 個網址")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "產生引註" }));
    await screen.findByText(/網站名稱/);
    await user.click(screen.getByRole("button", { name: "複製註解" }));

    expect(clipboardWrite).toHaveBeenCalledWith(
      "網站名稱，https://example.com（最後瀏覽日：2026年6月1日）。"
    );
  });

  it("submits generic attachment names instead of local file names", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({
        output: "ok",
        provider: "openai",
        model: "gpt-5.4-mini",
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<CitationGenerator />);
    await user.type(screen.getByLabelText("Provider API key"), "sk-user-test");

    const input = document.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const file = new File(["hello"], "client-case-file.png", {
      type: "image/png",
    });

    await user.upload(input, file);
    expect(await screen.findByText("client-case-file.png")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "產生引註" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    const init = fetchMock.mock.calls[0]?.[1];
    if (!init) throw new Error("fetch init missing");
    const body = JSON.parse(String(init.body)) as {
      providerApiKey: string;
      images: Array<{ name: string }>;
    };

    expect(body.providerApiKey).toBe("sk-user-test");
    expect(body.images[0]?.name).toBe("attachment-1.png");
    expect(JSON.stringify(body)).not.toContain("client-case-file.png");
  });

  it("limits image attachments before submit", async () => {
    const user = userEvent.setup();

    render(<CitationGenerator />);

    const input = document.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const files = Array.from(
      { length: 5 },
      (_, index) =>
        new File(["hello"], `case-${index + 1}.png`, { type: "image/png" })
    );

    await user.upload(input, files);

    expect(await screen.findByText("case-1.png")).toBeVisible();
    expect(screen.getByText("case-4.png")).toBeVisible();
    expect(screen.queryByText("case-5.png")).not.toBeInTheDocument();
    expect(screen.getByText(/up to 4 images/i)).toBeVisible();
  });

  it("rejects unsupported pasted image types before submit", async () => {
    render(<CitationGenerator />);

    const file = new File(["hello"], "case.gif", { type: "image/gif" });
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: {
        items: [
          {
            getAsFile: () => file,
            type: file.type,
          },
        ],
      },
    });

    act(() => {
      window.dispatchEvent(event);
    });

    await waitFor(() => {
      expect(screen.getByText(/Only PNG, JPEG, or WEBP/i)).toBeVisible();
    });
    expect(screen.queryByText("case.gif")).not.toBeInTheDocument();
  });
});
