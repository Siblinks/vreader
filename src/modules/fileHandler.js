export class FileHandler {
  getFileType(file) {
    const name = file.name.toLowerCase();
    const mime = file.type;

    if (name.endsWith('.pdf') || mime === 'application/pdf') {
      return 'pdf';
    }
    if (
      name.endsWith('.docx') ||
      mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      return 'docx';
    }
    if (name.endsWith('.txt') || mime === 'text/plain') {
      return 'txt';
    }
    if (mime.startsWith('image/')) {
      return 'image';
    }
    throw new Error('Unsupported file type');
  }

  getMaxFileSize() {
    return 100 * 1024 * 1024; // 100 MB
  }

  validateFile(file) {
    if (file.size > this.getMaxFileSize()) {
      throw new Error('File size exceeds 100 MB limit');
    }
    return true;
  }
}
