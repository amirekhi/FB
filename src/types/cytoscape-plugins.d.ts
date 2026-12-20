declare module 'cytoscape-dagre' {
  const dagre: (cy: any) => void;
  export default dagre;
}

declare module 'cytoscape-cose-bilkent' {
  const coseBilkent: (cy: any) => void;
  export default coseBilkent;
}

declare module 'cytoscape-context-menus' {
  /** Registers `cy.contextMenus` on the cytoscape constructor. */
  const registerContextMenus: (cy: any) => void;
  export default registerContextMenus;
}

/** Side-effect stylesheet bundled with cytoscape-context-menus (dynamic import in GraphCanvas). */
declare module 'cytoscape-context-menus/cytoscape-context-menus.css';

declare module 'cytoscape-edgehandles' {
  const edgehandles: (cy: any) => void;
  export default edgehandles;
}

declare module 'cytoscape-compound-drag-and-drop' {
  const registerCompoundDragAndDrop: (cy: any) => void;
  export default registerCompoundDragAndDrop;
}

declare module 'cytoscape-undo-redo' {
  const undoRedo: (cy: any) => void;
  export default undoRedo;
}

declare module 'jquery' {
  const jquery: any;
  export default jquery;
}


