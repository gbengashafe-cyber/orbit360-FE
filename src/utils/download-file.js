/** Saves text or a Blob from the browser as a file. */
export const downloadFile = (content, fileName, type = 'text/csv;charset=utf-8;') => {
  const url = window.URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};
