export { hexToCmyk, hexToRgb, rgbToCmyk } from "./colour";
export type { Cmyk } from "./colour";
export { MM_PER_INCH, PT_PER_INCH, mmToPt, mmToPx, ptToMm } from "./units";
export { priceJob } from "./pricing/price-job";
export type { PriceJobInput, PriceJobResult } from "./pricing/price-job";
export { discountBpForQuantity, nextTierAfter } from "./pricing/tiers";
export type { PriceTier } from "./pricing/tiers";
export { formatMinor, formatUnitMinor } from "./money";
export {
  parseProductConfig,
  productConfigSchema,
} from "./catalogue/product-config";
export type { ProductConfig, Shape } from "./catalogue/product-config";
export { FONT_FILES, DESIGNER_FONTS, isDesignerFontId } from "./fonts/catalogue";
export { validateDesign, elementIsPrintable } from "./constraints/validate-design";
export type {
  ConstraintIssue,
  ConstraintRules,
  ValidateDesignResult,
} from "./constraints/validate-design";
export { clampElementPose, fitDesignToTrim, scaleElementToFit } from "./constraints/fit-element";
export { applyTemplate, placeholderTexts } from "./layout/apply-template";
export { scoreDesign } from "./preflight/score-design";
export type {
  ImageAssetMeta,
  ReadinessScore,
  ScoreDeduction,
  ScoreDesignInput,
} from "./preflight/score-design";
export { detectUploadKind, MAX_UPLOAD_BYTES } from "./preflight/magic";
export { sanitiseSvg } from "./preflight/svg-sanitise";
export { parseDesign, designSchema } from "./layout/design";
export type {
  Design,
  DesignElement,
  ImageElement,
  ShapeElement,
  TextElement,
} from "./layout/design";
export { layoutDesign } from "./layout/layout-design";
export type {
  DesignLayout,
  DrawItem,
  LayoutDesignInput,
  LayoutDesignResult,
  LayoutIssue,
  PrintLayoutRules,
} from "./layout/layout-design";
export { mirrorLayout } from "./layout/mirror-layout";
export { fitText, textWidthMm } from "./fitting/fit-text";
export type { FitTextInput, FitTextResult } from "./fitting/fit-text";
export { glyphFontFromOpentype } from "./fitting/opentype-font";
export type { FontMap, GlyphFont } from "./fitting/glyph-font";
export {
  approvalDateStamp,
  csvRowSuffix,
  printFilename,
  printOutputLabel,
  productionObjectPath,
  BUSINESS_TIME_ZONE,
} from "./naming/print-filename";
export {
  defaultJobConfig,
  defaultOptionIds,
  jobConfigToQuery,
  optionsRateFor,
  parseJobConfigQuery,
  sizeRangeIssues,
} from "./catalogue/job-config";
export type {
  CatalogueMaterial,
  CatalogueOption,
  CatalogueTier,
  JobConfig,
} from "./catalogue/job-config";
