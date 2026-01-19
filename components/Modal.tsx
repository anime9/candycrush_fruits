import React from 'react';

interface ModalProps {
    title: string;
    message: string;
    buttonText: string;
    onAction: () => void;
    isOpen: boolean;
    type?: 'success' | 'failure';
}

export const Modal: React.FC<ModalProps> = ({ title, message, buttonText, onAction, isOpen, type = 'success' }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className={`
                bg-white rounded-3xl shadow-2xl p-8 max-w-sm w-full text-center
                transform transition-all duration-300 scale-100
                border-b-8 ${type === 'success' ? 'border-green-400' : 'border-red-400'}
            `}>
                <h2 className={`text-3xl font-bold mb-4 ${type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
                    {title}
                </h2>
                <p className="text-gray-600 mb-8 text-lg leading-relaxed">
                    {message}
                </p>
                <button
                    onClick={onAction}
                    className={`
                        w-full py-3 px-6 rounded-xl text-white font-bold text-lg shadow-lg
                        transition-transform hover:-translate-y-1 active:translate-y-0
                        ${type === 'success'
                            ? 'bg-gradient-to-r from-green-400 to-emerald-500 shadow-emerald-200'
                            : 'bg-gradient-to-r from-red-400 to-rose-500 shadow-rose-200'}
                    `}
                >
                    {buttonText}
                </button>
            </div>
        </div>
    );
};