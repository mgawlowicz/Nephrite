import React from "react";
import styles from "./ContextMenuOverlay.module.css";
import { ContextItem } from "./ContextItem";
import { MenuItem, CommandContext } from "../../../commands/types";

interface ContextGroupProps {
    items: MenuItem[];
    context: CommandContext;
    hideMenu: () => void;
}

export const ContextGroup: React.FC<ContextGroupProps> = ({ items, context, hideMenu }) => {
    if (items.length === 0) return null;

    // Group items by separators to render multiple subgroups if necessary
    const itemGroups: MenuItem[][] = [];
    let currentGroup: MenuItem[] = [];

    items.forEach((item) => {
        if (item.type === 'separator') {
            if (currentGroup.length > 0) {
                itemGroups.push([...currentGroup]);
                currentGroup = [];
            }
        } else {
            currentGroup.push(item);
        }
    });

    if (currentGroup.length > 0) {
        itemGroups.push(currentGroup);
    }

    return (
        <>
            {itemGroups.map((group, groupIndex) => (
                <div key={groupIndex} className={styles.contextItemWrapper}>
                    {group.map((item, index) => (
                        <ContextItem
                            key={item.id || index}
                            item={item}
                            context={context}
                            hideMenu={hideMenu}
                        />
                    ))}
                </div>
            ))}
        </>
    );
};
