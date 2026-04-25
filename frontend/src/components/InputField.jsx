import React from 'react';

const InputField = ({ label, icon: Icon, type = "text", error, ...props }) => (
  <div className="space-y-2 group">
    {label && (
      <label className="text-sm font-medium text-slate-400 ml-1 group-focus-within:text-emerald-400 transition-colors">
        {label}
      </label>
    )}
    <div className="relative">
      {Icon && (
        <Icon 
          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors" 
          size={18} 
        />
      )}
      <input
        type={type}
        className="input-field"
        {...props}
      />
    </div>
    {error && <p className="text-xs text-rose-500 ml-1">{error}</p>}
  </div>
);

export default InputField;
