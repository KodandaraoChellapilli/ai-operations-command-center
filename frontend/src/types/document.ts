export type DocumentStatus = "uploaded" | "processing" | "indexed" | "failed" | "deleted";

export type DocumentItem = {
  id: number;
  filename: string;
  company_id: number;
  status: DocumentStatus;
  content_type: string;
  file_size: number;
  created_at: string;
};
