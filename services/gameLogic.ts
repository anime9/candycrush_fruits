import { BoardState, Tile, THEMES, ItemType } from '../types';

export const GRID_SIZE = 8;

const generateId = () => Math.random().toString(36).substr(2, 9);

export const getRandomTile = (type: ItemType): Tile => {
  const set = THEMES[type];
  const content = set[Math.floor(Math.random() * set.length)];
  return {
    id: generateId(),
    content,
    isMatched: false
  };
};

export const createBoard = (type: ItemType): BoardState => {
  const board: BoardState = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const row: (Tile | null)[] = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      row.push(getRandomTile(type));
    }
    board.push(row);
  }
  return board;
};

// Check if two tiles are adjacent
export const isAdjacent = (r1: number, c1: number, r2: number, c2: number): boolean => {
  const dr = Math.abs(r1 - r2);
  const dc = Math.abs(c1 - c2);
  return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
};

// Find matches in the current board state
export const findMatches = (board: BoardState): { coords: [number, number][], score: number } => {
  const matchedCoords = new Set<string>();
  let score = 0;

  // Helper to check valid tile
  const get = (r: number, c: number) => {
      if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return null;
      // Safety check: ensure row exists before accessing column
      return board[r]?.[c];
  };

  // Horizontal
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE - 2; c++) {
      const t1 = get(r, c);
      const t2 = get(r, c + 1);
      const t3 = get(r, c + 2);

      // Only check if they exist and are not already processed/null (though our board keeps objects)
      if (t1 && t2 && t3 && !t1.isMatched && !t2.isMatched && !t3.isMatched &&
          t1.content === t2.content && t1.content === t3.content) {
        matchedCoords.add(`${r},${c}`);
        matchedCoords.add(`${r},${c + 1}`);
        matchedCoords.add(`${r},${c + 2}`);
        
        let k = 3;
        while (c + k < GRID_SIZE) {
            const next = get(r, c + k);
            if (next && next.content === t1.content && !next.isMatched) {
                matchedCoords.add(`${r},${c + k}`);
                k++;
            } else {
                break;
            }
        }
      }
    }
  }

  // Vertical
  for (let c = 0; c < GRID_SIZE; c++) {
    for (let r = 0; r < GRID_SIZE - 2; r++) {
      const t1 = get(r, c);
      const t2 = get(r + 1, c);
      const t3 = get(r + 2, c);

      if (t1 && t2 && t3 && !t1.isMatched && !t2.isMatched && !t3.isMatched &&
          t1.content === t2.content && t1.content === t3.content) {
        matchedCoords.add(`${r},${c}`);
        matchedCoords.add(`${r + 1},${c}`);
        matchedCoords.add(`${r + 2},${c}`);
        
         let k = 3;
         while (r + k < GRID_SIZE) {
             const next = get(r + k, c);
             if (next && next.content === t1.content && !next.isMatched) {
                 matchedCoords.add(`${r + k},${c}`);
                 k++;
             } else {
                 break;
             }
         }
      }
    }
  }

  if (matchedCoords.size > 0) {
      score = matchedCoords.size * 10;
      if (matchedCoords.size > 3) score += 20; 
      if (matchedCoords.size > 5) score += 50; 
  }

  const coords: [number, number][] = Array.from(matchedCoords).map(str => {
      const [r, c] = str.split(',').map(Number);
      return [r, c];
  });

  return { coords, score };
};

// Mark matches in place without removing them (for visual animation)
export const markMatches = (board: BoardState, matches: [number, number][]): BoardState => {
    // If board is somehow invalid, return it as is to avoid crash
    if (!board || board.length === 0) return board;

    const newBoard = board.map(row => row.map(tile => tile ? { ...tile } : null));
    matches.forEach(([r, c]) => {
        if (newBoard[r] && newBoard[r][c]) {
            newBoard[r][c]!.isMatched = true;
        }
    });
    return newBoard;
};

// Remove matched items and let items fall
export const resolveMatches = (board: BoardState, type: ItemType): BoardState => {
    if (!board || board.length === 0) return [];

    // Create deep copy to modify
    const newBoard = board.map(row => row.map(tile => tile ? { ...tile } : null));

    // 1. Remove isMatched items
    for(let r=0; r<GRID_SIZE; r++) {
        for(let c=0; c<GRID_SIZE; c++) {
            if (newBoard[r]?.[c]?.isMatched) {
                newBoard[r][c] = null;
            }
        }
    }

    // 2. Drop items down (keeping their IDs!)
    for (let c = 0; c < GRID_SIZE; c++) {
        let emptySlots = 0;
        for (let r = GRID_SIZE - 1; r >= 0; r--) {
            // Check existence for safety
            if (!newBoard[r]) continue;

            if (newBoard[r][c] === null) {
                emptySlots++;
            } else if (emptySlots > 0) {
                // Move tile down
                if (newBoard[r + emptySlots]) {
                    newBoard[r + emptySlots][c] = newBoard[r][c];
                    newBoard[r][c] = null;
                }
            }
        }

        // 3. Fill top with new items
        for (let r = 0; r < emptySlots; r++) {
             if (newBoard[r]) {
                newBoard[r][c] = getRandomTile(type);
             }
        }
    }

    return newBoard;
};