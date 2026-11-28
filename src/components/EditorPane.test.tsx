import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  disposedModels: [] as string[],
  createModel: vi.fn((_: string, __: string, uri: string) => ({
    dispose: vi.fn(() => mocks.disposedModels.push(uri)),
    isDisposed: () => false,
    getValue: () => "graph TD",
  })),
  createEditor: vi.fn((_host: HTMLElement, options: { model: unknown }) => ({
    addCommand: vi.fn(),
    dispose: vi.fn(),
    getModel: () => options.model,
    onDidChangeModelContent: () => ({ dispose: vi.fn() }),
    onDidChangeCursorPosition: () => ({ dispose: vi.fn() }),
    updateOptions: vi.fn(),
  })),
}));

vi.mock("../lib/monaco", () => {
  return {
    monaco: {
      KeyCode: { KeyS: 1 },
      KeyMod: { CtrlCmd: 1 },
      Uri: { parse: (value: string) => value },
      editor: {
        create: mocks.createEditor,
        createModel: mocks.createModel,
      },
    },
    monacoThemeId: () => "mermaid-dark",
    setupMonaco: vi.fn(),
  };
});

import {
  disposeDocumentModel,
  disposeRemovedDocumentModels,
  EditorPane,
} from "./EditorPane";

describe("EditorPane model lifecycle", () => {
  afterEach(() => {
    vi.clearAllMocks();
    mocks.disposedModels.length = 0;
  });

  it("disposes removed models but keeps models for open documents", () => {
    const pane = (documentId: string) => (
      <EditorPane
        key={documentId}
        documentId={documentId}
        content="graph TD"
        theme="dark"
        fontSize={14}
        wordWrap={false}
        lineNumbers
        onChange={vi.fn()}
        onCursorChange={vi.fn()}
        onSaveShortcut={vi.fn()}
        onReady={vi.fn()}
      />
    );
    const { rerender } = render(
      <>
        {pane("closed-document")}
        {pane("open-document")}
      </>,
    );
    const closedModel = mocks.createModel.mock.results[0]!.value;
    const openModel = mocks.createModel.mock.results[1]!.value;

    rerender(<>{pane("open-document")}</>);
    disposeRemovedDocumentModels(
      new Set(["closed-document", "open-document"]),
      new Set(["open-document"]),
    );

    expect(closedModel.dispose).toHaveBeenCalledOnce();
    expect(openModel.dispose).not.toHaveBeenCalled();
    disposeDocumentModel("open-document");
  });
});
