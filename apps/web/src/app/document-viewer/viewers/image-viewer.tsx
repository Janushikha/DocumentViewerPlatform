import type { ViewerProps } from '../viewer-registry';
import styles from '../document-viewer.module.css';

export function ImageViewer({ document, url, onLoad, onError }: ViewerProps) {
  return (
    <img
      src={url}
      alt={document.title}
      className={styles.image}
      onLoad={onLoad}
      onError={() => onError('Could not load the image preview.')}
    />
  );
}
