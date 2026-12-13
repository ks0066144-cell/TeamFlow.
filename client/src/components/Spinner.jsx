import { LoaderCircle } from "lucide-react";

export default function Spinner({ size = 18, label = "Loading" }) {
  return (
    <span className="spinner" role="status" aria-label={label}>
      <LoaderCircle size={size} strokeWidth={2.4} />
    </span>
  );
}
