export interface BinaryStatus {
  found: boolean;
  path: string | null;
  version: string | null;
  source: string;
  error: string | null;
}

export interface HardwareAccelerator {
  encoder: string;
  codec: string;
  vendor: string;
  verified: boolean;
  details: string;
}

export interface HeicSupportInfo {
  canDecode: boolean;
  canEncode: boolean;
  hasWarning: boolean;
  title: string;
  reason: string;
  solution: string;
}

export type AppPlatform = "windows" | "macos" | "linux";

export interface FfmpegStatusReport {
  platform: AppPlatform | string;
  ffmpeg: BinaryStatus;
  ffprobe: BinaryStatus;
  magick: BinaryStatus;
  customFfmpegPath: string | null;
  customFfprobePath: string | null;
  customMagickPath: string | null;
  searchedLocations: string[];
  hardwareAccelerators: HardwareAccelerator[];
  heicSupport: HeicSupportInfo;
}

export interface MetadataTag {
  key: string;
  value: string;
  source: string;
}

export interface MetadataSummary {
  createdUnixSecs: number | null;
  modifiedUnixSecs: number | null;
  hasExif: boolean;
  exifTagCount: number;
  tags: MetadataTag[];
}

export interface BppParameters {
  resolutionTier: string;
  baseThreshold30fps: number;
  fpsUsed: number;
  fpsFactor: number;
  finalThresholdBpp: number;
}

export interface TargetOption {
  id: string;
  label: string;
  isRecommended: boolean;
  estimatedNewBytesGpu: number;
  estimatedNewBytesCpu: number;
}

export interface MediaAnalysisReport {
  filePath: string;
  fileName: string;
  extension: string;
  kind: "video" | "photo";
  sizeBytes: number;
  width: number;
  height: number;
  codec: string;
  bpp: number | null;
  bppParameters: BppParameters | null;
  fps: number | null;
  durationSecs: number | null;
  bitrateBps: number | null;
  bitrateSource: string | null;
  bytesPerPixel: number | null;
  densityThreshold: number | null;
  hasAlpha: boolean | null;
  pixelFormat: string | null;
  isBloated: boolean;
  diagnosisLabel: string;
  reason: string;
  recommendation: string;
  defaultTarget: string;
  targetOptions: TargetOption[];
  estimatedNewBytes: number;
  estimatedSavingsBytes: number;
  estimatedSavingsPercent: number;
  metadata: MetadataSummary;
}

export interface ScanStartedEvent {
  folderPath: string;
  totalFiles: number;
}

export interface ScanProgressEvent {
  processed: number;
  total: number;
  currentFile: string;
  bloatedCount: number;
}

export interface ScanFileError {
  filePath: string;
  fileName: string;
  error: string;
}

export interface FolderScanReport {
  folderPath: string;
  cancelled: boolean;
  totalFiles: number;
  analyzedCount: number;
  bloatedCount: number;
  efficientCount: number;
  videoCount: number;
  photoCount: number;
  totalSizeBytes: number;
  totalEstimatedNewBytes: number;
  totalEstimatedSavingsBytes: number;
  totalEstimatedSavingsPercent: number;
  durationMs: number;
  items: MediaAnalysisReport[];
  errors: ScanFileError[];
  unrecognizedFiles: string[];
}

export interface MetadataVerificationReport {
  timestampsPreserved: boolean;
  sourceExifTags: number;
  outputExifTags: number;
  exifPreserved: boolean;
  details: string;
}

export interface QueueItemInput {
  filePath: string;
  kind: "video" | "photo";
  target: string;
  hasAlpha: boolean;
}

export type ConversionItemStatus =
  | "converted"
  | "skippedNotSmaller"
  | "failed"
  | "cancelled";

export interface ConversionItemResult {
  filePath: string;
  fileName: string;
  status: ConversionItemStatus;
  outputPath: string | null;
  backupPath: string | null;
  originalBytes: number;
  newBytes: number;
  savedBytes: number;
  encoderUsed: string;
  metadataReport: MetadataVerificationReport | null;
  message: string;
}

export interface QueueProgressEvent {
  index: number;
  total: number;
  currentFile: string;
  paused: boolean;
  convertedCount: number;
  skippedCount: number;
  failedCount: number;
  totalSavedBytes: number;
}

export interface ConversionQueueSummary {
  cancelled: boolean;
  total: number;
  convertedCount: number;
  skippedNotSmallerCount: number;
  failedCount: number;
  cancelledCount: number;
  totalOriginalBytes: number;
  totalNewBytes: number;
  totalSavedBytes: number;
  metadataVerifiedCount: number;
  metadataWarningCount: number;
  copiedUnselectedCount: number;
  totalFilesInOutput: number;
  results: ConversionItemResult[];
}
