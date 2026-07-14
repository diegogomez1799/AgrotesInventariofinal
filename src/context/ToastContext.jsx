import { createContext, useContext, useState } from "react";

const ToastContext = createContext();

export function ToastProvider({ children }) {
  const [toast, setToast] = useState({
    visible: false,
    mensaje: "",
    tipo: "success",
  });

  function mostrarToast(mensaje, tipo = "success") {
    setToast({
      visible: true,
      mensaje,
      tipo,
    });

    setTimeout(() => {
      setToast({
        visible: false,
        mensaje: "",
        tipo: "success",
      });
    }, 3000);
  }

  return (
    <ToastContext.Provider
      value={{
        toast,
        mostrarToast,
      }}
    >
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
