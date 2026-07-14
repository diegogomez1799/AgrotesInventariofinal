import AppRouter from "./routes/AppRouter";

import { ToastProvider } from "./context/ToastContext";

import Toast from "./components/Toast/Toast";

function App() {
  return (
    <ToastProvider>
      <Toast />

      <AppRouter />
    </ToastProvider>
  );
}

export default App;
