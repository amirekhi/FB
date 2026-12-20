declare module 'mammoth' {
  export interface MammothMessage {
    type: string;
    message: string;
  }

  export interface ConvertToMarkdownResult {
    value: string;
    messages: MammothMessage[];
  }

  export function convertToMarkdown(input: {
    buffer: Buffer;
  }): Promise<ConvertToMarkdownResult>;

  const mammoth: {
    convertToMarkdown: typeof convertToMarkdown;
  };

  export default mammoth;
}
