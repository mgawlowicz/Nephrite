import React, { useRef } from "react";
import Panel from "./panel/Panel";
import styles from "./main-view.module.css";
import { useAppStore } from "../store/useAppStore";
import { 
  Group as PanelGroup, 
  Panel as ResizablePanel, 
  Separator as PanelResizeHandle,
  GroupImperativeHandle
} from "react-resizable-panels";

export default function MainView() {
  const layout = useAppStore(state => state.layout);
  const groupRef = useRef<GroupImperativeHandle>(null);

  const resetLayout = () => {
    if (groupRef.current && layout.length === 2) {
      // setLayout expects a record of panelId -> percentage
      const newLayout = {
        [layout[0]]: 50,
        [layout[1]]: 50,
      };
      groupRef.current.setLayout(newLayout);
    }
  };

  return (
    <div className={styles.mainView}>
      <PanelGroup orientation="horizontal" groupRef={groupRef}>
        {layout.map((panelId, colIdx) => (
          <React.Fragment key={panelId}>
            {colIdx > 0 && (
              <PanelResizeHandle 
                className={styles.resizeHandle}
                onDoubleClick={resetLayout}
              >
                <div className={styles.accentLine} />
              </PanelResizeHandle>
            )}
            <ResizablePanel 
              key={panelId}
              id={panelId}
              defaultSize={100 / layout.length} 
              // minSize is set to a value that allows CSS min-width to take over
              minSize={10} 
            >
              <Panel panelId={panelId} />
            </ResizablePanel>
          </React.Fragment>
        ))}
      </PanelGroup>
    </div>
  );
}
