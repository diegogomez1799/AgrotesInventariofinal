import { useToast } from "../../context/ToastContext";

import "./Toast.css";

function Toast() {
  const { toast } = useToast();

  if (!toast.visible) return null;

  return <div className={`toast ${toast.tipo}`}>{toast.mensaje}</div>;
}

export default Toast;
