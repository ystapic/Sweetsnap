import { create } from 'zustand';

interface CaptureState {
  // Image data from camera or gallery
  imageBase64: string | null;
  textDescription: string;
  emptyStomach: boolean;
  isExample: boolean;

  // Analysis result (to pass from analysis screen to results screen)
  analysisData: any | null;

  // Actions
  setImageBase64: (base64: string | null) => void;
  setTextDescription: (desc: string) => void;
  setEmptyStomach: (val: boolean) => void;
  setIsExample: (val: boolean) => void;
  setAnalysisData: (data: any) => void;
  reset: () => void;
}

export const useCaptureStore = create<CaptureState>((set) => ({
  imageBase64: null,
  textDescription: '',
  emptyStomach: false,
  isExample: false,
  analysisData: null,

  setImageBase64: (base64) => set({ imageBase64: base64 }),
  setTextDescription: (desc) => set({ textDescription: desc }),
  setEmptyStomach: (val) => set({ emptyStomach: val }),
  setIsExample: (val) => set({ isExample: val }),
  setAnalysisData: (data) => set({ analysisData: data }),
  reset: () =>
    set({
      imageBase64: null,
      textDescription: '',
      emptyStomach: false,
      isExample: false,
      analysisData: null,
    }),
}));
