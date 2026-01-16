import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'info';
  size?: 'sm' | 'md' | 'lg';
}

const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}) => {
  const baseStyles = 'font-bold py-2 px-4 rounded-full transition-all duration-300 transform hover:scale-105 shadow-md';
  let variantStyles = '';
  let sizeStyles = '';

  switch (variant) {
    case 'primary':
      variantStyles = 'bg-blue-500 hover:bg-blue-600 text-white';
      break;
    case 'secondary':
      variantStyles = 'bg-gray-300 hover:bg-gray-400 text-gray-800';
      break;
    case 'success':
      variantStyles = 'bg-green-500 hover:bg-green-600 text-white';
      break;
    case 'danger':
      variantStyles = 'bg-red-500 hover:bg-red-600 text-white';
      break;
    case 'info':
      variantStyles = 'bg-yellow-500 hover:bg-yellow-600 text-white';
      break;
    default:
      variantStyles = 'bg-blue-500 hover:bg-blue-600 text-white';
  }

  switch (size) {
    case 'sm':
      sizeStyles = 'text-sm py-1.5 px-3';
      break;
    case 'md':
      sizeStyles = 'text-base py-2 px-4';
      break;
    case 'lg':
      sizeStyles = 'text-lg py-3 px-6';
      break;
    default:
      sizeStyles = 'text-base py-2 px-4';
  }

  return (
    <button
      className={`${baseStyles} ${variantStyles} ${sizeStyles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export default Button;
