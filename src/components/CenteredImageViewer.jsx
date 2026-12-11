import { Component } from 'react';
import { createPortal } from 'react-dom';

export default class CenteredImageViewer extends Component {
  previousOverflow = '';

  previousPaddingRight = '';

  componentDidMount() {
    if (this.props.photo) this.openViewer();
  }

  componentDidUpdate(previousProps) {
    if (!previousProps.photo && this.props.photo) {
      this.openViewer();
    } else if (previousProps.photo && !this.props.photo) {
      this.closeViewer();
    }
  }

  componentWillUnmount() {
    this.closeViewer();
  }

  openViewer() {
    this.previousOverflow = document.body.style.overflow;
    this.previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    window.addEventListener('keydown', this.handleKeyDown);
  }

  closeViewer() {
    document.body.style.overflow = this.previousOverflow;
    document.body.style.paddingRight = this.previousPaddingRight;
    window.removeEventListener('keydown', this.handleKeyDown);
  }

  handleKeyDown = (event) => {
    if (event.key === 'Escape') this.props.onClose();
  };

  render() {
    const { photo, onClose } = this.props;
    if (!photo || typeof document === 'undefined') return null;

    return createPortal(
      <div
        className="centered-image-viewer"
        role="dialog"
        aria-modal="true"
        aria-label={`Evidencia: ${photo.label}`}
        onClick={onClose}
      >
        <figure
          className="centered-image-viewer__frame"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            className="centered-image-viewer__close"
            onClick={onClose}
            aria-label="Cerrar imagen"
            autoFocus
          >
            ×
          </button>
          <img src={photo.src} alt={`Evidencia ${photo.label.toLowerCase()}`} />
          <figcaption>{photo.label}</figcaption>
        </figure>
      </div>,
      document.body
    );
  }
}
