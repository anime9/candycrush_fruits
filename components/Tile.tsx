import React from 'react';
import { Tile as TileType } from '../types';

interface TileProps {
  tile: TileType;
  row: number;
  col: number;
  selected: boolean;
  onClick: () => void;
  disabled: boolean;
}

const Tile: React.FC<TileProps> = ({ tile, row, col, selected, onClick, disabled }) => {
  // 100% / 8 = 12.5%
  const style: React.CSSProperties = {
      position: 'absolute',
      width: '12.5%',
      height: '12.5%',
      top: `${row * 12.5}%`,
      left: `${col * 12.5}%`,
      transition: 'top 0.4s cubic-bezier(0.2, 0.8, 0.2, 1), left 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)',
      zIndex: selected ? 20 : 10,
  };

  return (
    <div 
        style={style}
        className="p-1 sm:p-2 box-border"
    >
        <button
          onClick={onClick}
          disabled={disabled}
          className={`
            w-full h-full flex items-center justify-center
            text-3xl sm:text-4xl select-none
            transition-transform duration-200
            rounded-full
            ${selected ? 'animate-selected bg-white/40 shadow-lg ring-4 ring-pink-400' : 'hover:scale-110 active:scale-95'}
            ${tile.isMatched ? 'animate-pop-out' : 'animate-pop-in'}
          `}
          style={{
              textShadow: '2px 2px 4px rgba(0,0,0,0.15)'
          }}
        >
          {tile.content}
        </button>
    </div>
  );
};

export default React.memo(Tile);