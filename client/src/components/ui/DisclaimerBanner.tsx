const disclaimerText =
  'Medical Disclaimer: CuraLink is for research support only and does not provide medical advice, diagnosis, or treatment recommendations.';

export const DisclaimerBanner = () => {
  return (
    <div className="w-full rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm animate-fadeIn">
      <strong className="font-semibold">Important:</strong> {disclaimerText}
    </div>
  );
};
