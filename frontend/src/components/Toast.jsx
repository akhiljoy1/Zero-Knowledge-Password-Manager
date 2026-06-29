/* eslint-disable react-refresh/only-export-components */
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Info, X } from 'lucide-react';

const icons = {
  success: <CheckCircle size={18} />,
  error:   <XCircle    size={18} />,
  info:    <Info        size={18} />,
};

const Toast = ({ toasts, onDismiss }) => (
  <div className="toast-container">
    <AnimatePresence>
      {toasts.map(t => (
        <motion.div
          key={t.id}
          className={`toast-item toast-${t.type}`}
          initial={{ opacity: 0, y: 20, scale: 0.8 }}
          animate={{ opacity: 1, y: 0,  scale: 1 }}
          exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        >
          <span className="toast-icon">{icons[t.type] || icons.info}</span>
          <span className="toast-msg">{t.message}</span>
          <button className="toast-close" onClick={() => onDismiss(t.id)}>
            <X size={16} />
          </button>
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);

/**
 * useToast hook — returns { toasts, toast, dismissToast }
 * Usage: const { toasts, toast, dismissToast } = useToast();
 *        toast.success('Saved!');
 */
export const useToast = () => {
  const [toasts, setToasts] = React.useState([]);

  const dismissToast = (id) => setToasts(prev => prev.filter(t => t.id !== id));

  const push = (message, type = 'info', duration = 3000) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => dismissToast(id), duration);
  };

  const toast = {
    success: (msg) => push(msg, 'success'),
    error:   (msg) => push(msg, 'error'),
    info:    (msg) => push(msg, 'info'),
  };

  return { toasts, toast, dismissToast };
};

export default Toast;
