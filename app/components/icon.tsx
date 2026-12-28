const PATHS = {
  add: "M12 5v14M5 12h14",
  back: "M14.5 5l-7 7 7 7",
  camera: "M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  check: "M5 12.500l4.500 4.500L19 7.500",
  close: "M6 6l12 12M18 6L6 18",
  draw: "M4 20c4-1 3-5 6-5s2 4 5 4 3-2 5-3M12 11l6-7 2 2-7 6z",
  edit: "M5 19l1-4L16 5l3 3L9 18z",
  erase: "M9 19L4.500 14.500 14 5l5.500 5.500L11 19zM9.500 9.500l5.500 5.500M9 19h11",
  photos: "M7 4h13v13H7zM4 8v12h12M7 14l4-4 3.500 3.500L16.500 11.500 20 15",
  compare: "M12 4v16M9 7H4v10h5M15 7h5v10h-5",
  redo: "M15 5l4 4-4 4M19 9H10a5 5 0 0 0 0 10h4",
  ruler: "M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2",
  signOut: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
  undo: "M9 5L5 9l4 4M5 9h9a5 5 0 0 1 0 10h-4",
  water: "M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8 8 12 3z",
};

export function Icon({ name, large = false }: { name: keyof typeof PATHS; large?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`${large ? "size-12" : "size-6"} shrink-0`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
