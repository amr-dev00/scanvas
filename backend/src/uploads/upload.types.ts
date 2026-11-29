export const UPLOAD_KINDS = ['pdf', 'image', 'logo'] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];
