import ArchiveIcon from "/assets/outlined-icons/new-icons/collections-icons/archive-fill.svg?react";
import BrainIcon from "/assets/outlined-icons/new-icons/collections-icons/brain-fill.svg?react";
import CodeIcon from "/assets/outlined-icons/new-icons/collections-icons/code-fill.svg?react";
import CrownIcon from "/assets/outlined-icons/new-icons/collections-icons/crown-fill.svg?react";
import DatabaseIcon from "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg?react";
import FileArchiveIcon from "/assets/outlined-icons/new-icons/collections-icons/file-archive-fill.svg?react";
import FolderLockIcon from "/assets/outlined-icons/new-icons/collections-icons/folder-lock-fill.svg?react";
import FolderStarIcon from "/assets/outlined-icons/new-icons/collections-icons/folder-star-fill.svg?react";
import GameIcon from "/assets/outlined-icons/new-icons/collections-icons/game-controller-fill.svg?react";
import HardDriveIcon from "/assets/outlined-icons/new-icons/collections-icons/hard-drive-fill.svg?react";
import ImageIcon from "/assets/outlined-icons/new-icons/collections-icons/image-fill.svg?react";
import JoystickIcon from "/assets/outlined-icons/new-icons/collections-icons/joystick-fill.svg?react";
import MusicIcon from "/assets/outlined-icons/new-icons/collections-icons/music-notes-fill.svg?react";
import StarIcon from "/assets/outlined-icons/new-icons/collections-icons/star-fill.svg?react";
import TerminalIcon from "/assets/outlined-icons/new-icons/collections-icons/terminal-fill.svg?react";
import VideoIcon from "/assets/outlined-icons/new-icons/collections-icons/video-fill.svg?react";

export interface CollectionIcon {
    id: string;
    Component: React.FC<React.SVGProps<SVGSVGElement>>;
    src: string;
}

export const COLLECTION_ICONS: CollectionIcon[] = [
    { id: "archive", Component: ArchiveIcon, src: "/assets/outlined-icons/new-icons/collections-icons/archive-fill.svg" },
    { id: "brain", Component: BrainIcon, src: "/assets/outlined-icons/new-icons/collections-icons/brain-fill.svg" },
    { id: "code", Component: CodeIcon, src: "/assets/outlined-icons/new-icons/collections-icons/code-fill.svg" },
    { id: "crown", Component: CrownIcon, src: "/assets/outlined-icons/new-icons/collections-icons/crown-fill.svg" },
    { id: "database", Component: DatabaseIcon, src: "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg" },
    { id: "file-archive", Component: FileArchiveIcon, src: "/assets/outlined-icons/new-icons/collections-icons/file-archive-fill.svg" },
    { id: "folder-lock", Component: FolderLockIcon, src: "/assets/outlined-icons/new-icons/collections-icons/folder-lock-fill.svg" },
    { id: "folder-star", Component: FolderStarIcon, src: "/assets/outlined-icons/new-icons/collections-icons/folder-star-fill.svg" },
    { id: "game", Component: GameIcon, src: "/assets/outlined-icons/new-icons/collections-icons/game-controller-fill.svg" },
    { id: "hard-drive", Component: HardDriveIcon, src: "/assets/outlined-icons/new-icons/collections-icons/hard-drive-fill.svg" },
    { id: "image", Component: ImageIcon, src: "/assets/outlined-icons/new-icons/collections-icons/image-fill.svg" },
    { id: "joystick", Component: JoystickIcon, src: "/assets/outlined-icons/new-icons/collections-icons/joystick-fill.svg" },
    { id: "music", Component: MusicIcon, src: "/assets/outlined-icons/new-icons/collections-icons/music-notes-fill.svg" },
    { id: "star", Component: StarIcon, src: "/assets/outlined-icons/new-icons/collections-icons/star-fill.svg" },
    { id: "terminal", Component: TerminalIcon, src: "/assets/outlined-icons/new-icons/collections-icons/terminal-fill.svg" },
    { id: "video", Component: VideoIcon, src: "/assets/outlined-icons/new-icons/collections-icons/video-fill.svg" },
];

export const getCollectionIcon = (srcOrId?: string) => {
    return COLLECTION_ICONS.find(i => i.src === srcOrId || i.id === srcOrId);
};
