export interface InsulinCalculation {
  insulin_min: number;
  insulin_max: number;
  carb_bolus_min: number;
  carb_bolus_max: number;
  correction_bolus: number;
  safety_cap_applied: boolean;
}

export interface UserProfile {
  insulin_to_carb_ratio: number;
  correction_factor: number;
  target_glucose: number;
  max_bolus: number;
  active_insulin_duration: number;
  insulin_type: string;
}

export function calculateInsulin(
  carbsMin: number,
  carbsMax: number,
  profile: UserProfile,
  currentGlucose?: number,
  confidence: number = 0.8
): InsulinCalculation {
  const { insulin_to_carb_ratio, correction_factor, target_glucose, max_bolus } = profile;

  // Carb bolus calculation
  let carbBolusMin = carbsMin / insulin_to_carb_ratio;
  let carbBolusMax = carbsMax / insulin_to_carb_ratio;

  // Correction bolus
  let correctionBolus = 0;
  if (currentGlucose && currentGlucose > target_glucose) {
    correctionBolus = (currentGlucose - target_glucose) / correction_factor;
  }

  // Total insulin
  let totalMin = carbBolusMin + correctionBolus;
  let totalMax = carbBolusMax + correctionBolus;

  // Widen range if confidence is low
  if (confidence < 0.7) {
    const rangeAdjustment = (totalMax - totalMin) * 0.3;
    totalMin = Math.max(0, totalMin - rangeAdjustment);
    totalMax = totalMax + rangeAdjustment;
  }

  // Apply safety cap
  let safetyCap = false;
  if (totalMax > max_bolus) {
    totalMax = max_bolus;
    safetyCap = true;
  }
  if (totalMin > max_bolus) {
    totalMin = max_bolus;
    safetyCap = true;
  }

  // Round to 0.5u increments
  totalMin = Math.round(totalMin * 2) / 2;
  totalMax = Math.round(totalMax * 2) / 2;
  carbBolusMin = Math.round(carbBolusMin * 2) / 2;
  carbBolusMax = Math.round(carbBolusMax * 2) / 2;
  correctionBolus = Math.round(correctionBolus * 2) / 2;

  return {
    insulin_min: totalMin,
    insulin_max: totalMax,
    carb_bolus_min: carbBolusMin,
    carb_bolus_max: carbBolusMax,
    correction_bolus: correctionBolus,
    safety_cap_applied: safetyCap,
  };
}
