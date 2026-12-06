import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Paperclip, Upload, XCircle } from 'lucide-react';
import PropTypes from 'prop-types';
import { toast } from 'sonner';
import { MAX_FILE_SIZE_MB } from './constants';

const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

export function FileUploader({ files, setFiles, title, description, id, maxSizeMB = MAX_FILE_SIZE_MB }) {
  const handleFileChange = (e) => {
    const incoming = Array.from(e.target.files);
    const accepted = incoming.filter((file) => file.size <= maxSizeMB * 1024 * 1024);

    if (accepted.length < incoming.length) {
      toast.error(`Some files were skipped because they exceed ${maxSizeMB}MB`);
    }

    setFiles((prev) => [...prev, ...accepted]);
    e.target.value = ''; // allows re-selecting the same file after removing it
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{title}</Label>
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
        <Upload className="w-6 h-6 mx-auto text-gray-400 mb-2" />
        <Input id={id} type="file" multiple onChange={handleFileChange} className="text-sm" />
        {description && <p className="text-xs text-gray-500 mt-1">{description}</p>}
      </div>

      {files.length > 0 && (
        <div className="space-y-2 pt-2">
          {files.map((file, index) => (
            <div
              key={`${file.name}-${file.lastModified}-${index}`}
              className="flex items-center justify-between p-2 bg-gray-50 rounded-lg"
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <Paperclip className="w-4 h-4 text-gray-500 flex-shrink-0" />
                <div className="truncate">
                  <p className="text-sm font-medium truncate" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${file.name}`}
                onClick={() => removeFile(index)}
                className="text-red-500 hover:text-red-700 h-6 w-6"
              >
                <XCircle className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

FileUploader.propTypes = {
  files: PropTypes.array.isRequired,
  setFiles: PropTypes.func.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  id: PropTypes.string.isRequired,
  maxSizeMB: PropTypes.number,
};
