import React, { useState, useEffect, useCallback, useRef } from 'react';
import { BoardState, GameStatus, ItemType, LevelConfig, THEMES } from './types';
import { createBoard, findMatches, resolveMatches, markMatches, isAdjacent, GRID_SIZE } from './services/gameLogic';
import { generateLevelTheme, generateGameOverMessage } from './services/geminiService';
import Tile from './components/Tile';
import { Modal } from './components/Modal';
import { RefreshCw, Zap, Trophy, Heart } from 'lucide-react';

// Audio feedback (dummy logic for now)
const playSound = (type: 'pop' | 'swap' | 'win') => {
    // Placeholder
};

const INITIAL_MOVES = 20;
const INITIAL_TARGET = 1000;

export default function App() {
  const [level, setLevel] = useState(1);
  // Initialize with a valid board to prevent render crashes
  const [board, setBoard] = useState<BoardState>(() => createBoard(ItemType.FRUIT));
  const [status, setStatus] = useState<GameStatus>(GameStatus.IDLE);
  const [selectedPos, setSelectedPos] = useState<[number, number] | null>(null);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(INITIAL_MOVES);
  const [levelTarget, setLevelTarget] = useState(INITIAL_TARGET);
  const [levelStory, setLevelStory] = useState("Loading adventure...");
  const [themeType, setThemeType] = useState<ItemType>(ItemType.FRUIT);
  const [gameOverMsg, setGameOverMsg] = useState("");
  // Track last swap for reversion
  const [lastSwap, setLastSwap] = useState<{r1: number, c1: number, r2: number, c2: number} | null>(null);

  const processingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialize Level
  const initLevel = useCallback(async (lvl: number, type: ItemType) => {
    setStatus(GameStatus.PROCESSING);
    setScore(0);
    setMoves(Math.max(10, INITIAL_MOVES - (lvl * 1)));
    setLevelTarget(INITIAL_TARGET + (lvl * 500));
    setLastSwap(null);
    // Synchronously set a new board
    setBoard(createBoard(type));
    setThemeType(type);

    const story = await generateLevelTheme(lvl, type);
    setLevelStory(story);
    setStatus(GameStatus.IDLE);
  }, []);

  // Initial Boot - fetch story only, board is already init by useState
  useEffect(() => {
    // We only call this to get the story and ensure sync, 
    // but we can skip board recreation if we want, or just let it reset.
    // Let's reset to be safe.
    initLevel(1, ItemType.FRUIT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // GAME LOOP
  useEffect(() => {
    // Safety guard: Don't run logic if board is empty
    if (!board || board.length === 0 || status === GameStatus.GAME_OVER || status === GameStatus.LEVEL_COMPLETE) return;

    // Delay dependent on status:
    // SWAPPING: Wait 550ms for CSS transition (0.4s) to finish + buffer.
    // PROCESSING: Wait 300ms for general updates.
    const delay = status === GameStatus.SWAPPING ? 550 : 300;

    const loopTimer = setTimeout(() => {
        const { coords, score: matchScore } = findMatches(board);

        if (coords.length > 0) {
            // MATCHES FOUND
            if (status !== GameStatus.PROCESSING) {
                setStatus(GameStatus.PROCESSING);
            }
            
            // Valid move confirmed, clear revert history
            if (lastSwap) setLastSwap(null);

            // Step 1: Visually mark them as matched (if not already)
            // We check if any of the found coords are NOT matched in the current board
            const needsMarking = coords.some(([r, c]) => board[r] && board[r][c] && !board[r][c]!.isMatched);

            if (needsMarking) {
                playSound('pop');
                setBoard(prev => markMatches(prev, coords));
                setScore(prev => prev + matchScore);
                // Wait for the "pop-out" animation to play before removing
            } else {
                // Step 2: They are already marked. Time to resolve (remove & drop).
                // We add a delay to let the marking animation finish
                processingTimeout.current = setTimeout(() => {
                    const newBoard = resolveMatches(board, themeType);
                    setBoard(newBoard);
                    // After this update, the effect will run again. 
                    // New items appear, old items fall (CSS transition).
                    // Then it will check for matches again.
                }, 400); // 400ms matches CSS animation time
            }

        } else {
            // NO MATCHES FOUND
            if (status === GameStatus.SWAPPING && lastSwap) {
                // Invalid swap! Revert.
                const { r1, c1, r2, c2 } = lastSwap;
                const newBoard = board.map(row => [...row]);
                
                // Perform reverse swap
                if (newBoard[r1] && newBoard[r2]) {
                    const t1 = newBoard[r1][c1];
                    const t2 = newBoard[r2][c2];
                    newBoard[r1][c1] = t2;
                    newBoard[r2][c2] = t1;
                    setBoard(newBoard);
                }

                // Clear swap history and refund move
                setLastSwap(null);
                setMoves(prev => prev + 1);
                
                // NOTE: We do NOT set status to IDLE yet.
                // We stay in SWAPPING (or could use REVERTING) so that the loop runs again
                // after the revert animation completes (controlled by 'delay' next run).
            
            } else if (status === GameStatus.PROCESSING || status === GameStatus.SWAPPING) {
                // Board is stable
                setStatus(GameStatus.IDLE);
                setLastSwap(null);
                
                // Win/Loss Checks
                if (score >= levelTarget) {
                    setStatus(GameStatus.LEVEL_COMPLETE);
                } else if (moves <= 0) {
                    handleGameOver();
                }
            }
        }
    }, delay);

    return () => {
        clearTimeout(loopTimer);
        if (processingTimeout.current) clearTimeout(processingTimeout.current);
    };
  }, [board, status, score, moves, levelTarget, themeType, lastSwap]);

  const handleGameOver = async () => {
      setStatus(GameStatus.GAME_OVER);
      const msg = await generateGameOverMessage(score, level);
      setGameOverMsg(msg);
  };

  const handleTileClick = (r: number, c: number) => {
    if (status !== GameStatus.IDLE) return;

    if (!selectedPos) {
      setSelectedPos([r, c]);
      playSound('swap');
    } else {
      const [sr, sc] = selectedPos;
      if (sr === r && sc === c) {
        setSelectedPos(null);
      } else if (isAdjacent(sr, sc, r, c)) {
        attemptSwap(sr, sc, r, c);
        setSelectedPos(null);
      } else {
        setSelectedPos([r, c]);
        playSound('swap');
      }
    }
  };

  const attemptSwap = (r1: number, c1: number, r2: number, c2: number) => {
    setStatus(GameStatus.SWAPPING);
    setMoves(prev => prev - 1);
    playSound('swap');
    
    // Store swap for potential revert
    setLastSwap({r1, c1, r2, c2});

    // Perform Swap
    const newBoard = board.map(row => [...row]);
    
    // Check bounds just in case
    if (!newBoard[r1] || !newBoard[r2]) return;

    const t1 = newBoard[r1][c1];
    const t2 = newBoard[r2][c2];
    newBoard[r1][c1] = t2;
    newBoard[r2][c2] = t1;
    setBoard(newBoard);

    // Note: Revert logic is now handled in the main useEffect loop 
    // to ensure animations play fully before checking/reverting.
  };

  const nextLevel = () => {
      const nextLvl = level + 1;
      setLevel(nextLvl);
      const types = [ItemType.FRUIT, ItemType.ANIMAL, ItemType.GEM];
      const nextType = types[(nextLvl - 1) % types.length];
      initLevel(nextLvl, nextType);
  };

  const restartGame = () => {
      setLevel(1);
      initLevel(1, ItemType.FRUIT);
  };

  const getBackgroundGradient = () => {
      switch(themeType) {
          case ItemType.FRUIT: return "from-orange-100 to-rose-200";
          case ItemType.ANIMAL: return "from-green-100 to-emerald-200";
          case ItemType.GEM: return "from-indigo-100 to-purple-200";
          default: return "from-gray-100 to-gray-200";
      }
  };

  // Flatten board for rendering to support absolute positioning with keys
  // We only render non-null tiles. Null tiles (empty slots) are invisible.
  const renderTiles = [];
  // Ensure board is valid before looping
  if (board && board.length > 0) {
      for(let r=0; r<GRID_SIZE; r++) {
          if (!board[r]) continue; // Skip invalid rows
          for(let c=0; c<GRID_SIZE; c++) {
              const tile = board[r][c];
              if (tile) {
                  renderTiles.push(
                      <Tile
                        key={tile.id} // CRITICAL: Use ID as key for smooth movement
                        tile={tile}
                        row={r}
                        col={c}
                        selected={selectedPos?.[0] === r && selectedPos?.[1] === c}
                        onClick={() => handleTileClick(r, c)}
                        disabled={status === GameStatus.PROCESSING || status === GameStatus.GAME_OVER || status === GameStatus.SWAPPING}
                      />
                  );
              }
          }
      }
  }

  return (
    <div className={`min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br ${getBackgroundGradient()} p-4 overflow-hidden`}>

      {/* Header */}
      <div className="w-full max-w-md mb-6 space-y-4">
        <div className="flex justify-between items-end">
             <div>
                <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-violet-500 drop-shadow-sm">
                    Emoji Crush
                </h1>
                <p className="text-sm font-medium text-gray-600 mt-1 opacity-90 animate-pulse">
                    {levelStory}
                </p>
             </div>
             <div className="text-right">
                <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">Level</div>
                <div className="text-3xl font-black text-gray-800 leading-none">{level}</div>
             </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
             <div className="bg-white/60 backdrop-blur-md rounded-2xl p-3 shadow-sm border border-white/50 flex flex-col items-center">
                <div className="flex items-center text-rose-500 mb-1">
                    <Heart size={16} fill="currentColor" />
                </div>
                <span className="text-xl font-bold text-gray-700">{moves}</span>
                <span className="text-[10px] uppercase font-bold text-gray-400">Moves</span>
             </div>
             <div className="bg-white/60 backdrop-blur-md rounded-2xl p-3 shadow-sm border border-white/50 flex flex-col items-center">
                <div className="flex items-center text-yellow-500 mb-1">
                    <Trophy size={16} fill="currentColor" />
                </div>
                <span className="text-xl font-bold text-gray-700">{score}</span>
                <span className="text-[10px] uppercase font-bold text-gray-400">Score</span>
             </div>
             <div className="bg-white/60 backdrop-blur-md rounded-2xl p-3 shadow-sm border border-white/50 flex flex-col items-center">
                <div className="flex items-center text-blue-500 mb-1">
                    <Zap size={16} fill="currentColor" />
                </div>
                <span className="text-xl font-bold text-gray-700">{levelTarget}</span>
                <span className="text-[10px] uppercase font-bold text-gray-400">Target</span>
             </div>
        </div>
        
        <div className="w-full h-3 bg-white/50 rounded-full overflow-hidden shadow-inner">
            <div 
                className="h-full bg-gradient-to-r from-green-400 to-emerald-500 transition-all duration-700 ease-out"
                style={{ width: `${Math.min(100, (score / levelTarget) * 100)}%` }}
            />
        </div>
      </div>

      {/* Game Board Container */}
      <div 
        className="bg-white/40 backdrop-blur-lg p-3 rounded-3xl shadow-2xl border-4 border-white/60 select-none relative"
        style={{ width: '100%', maxWidth: '450px', aspectRatio: '1/1' }}
      >
          {/* Inner relative container for absolute tiles */}
          <div className="w-full h-full relative rounded-xl overflow-hidden bg-white/30">
              {renderTiles}
          </div>
      </div>

      {/* Controls */}
      <div className="mt-8 flex gap-4">
        <button 
            onClick={() => initLevel(level, themeType)}
            className="flex items-center gap-2 px-6 py-3 bg-white/80 hover:bg-white rounded-full font-bold text-gray-600 shadow-md transition-all hover:scale-105 active:scale-95"
        >
            <RefreshCw size={18} />
            Reset Board
        </button>
      </div>

      <Modal 
        isOpen={status === GameStatus.LEVEL_COMPLETE}
        title="Level Complete!"
        message={`You smashed the target! Score: ${score}. Get ready for the next challenge.`}
        buttonText="Next Level"
        onAction={nextLevel}
      />

      <Modal 
        isOpen={status === GameStatus.GAME_OVER}
        title="Out of Moves!"
        message={gameOverMsg || "Don't give up! The emojis are waiting for you."}
        buttonText="Try Again"
        type="failure"
        onAction={restartGame}
      />
    </div>
  );
}