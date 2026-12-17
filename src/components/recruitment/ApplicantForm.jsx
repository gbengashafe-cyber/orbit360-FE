import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, UserPlus } from 'lucide-react';
import { recruitmentService } from '@/api';
import { showToast } from '@/utils/toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose
} from "@/components/ui/dialog";

export default function ApplicantForm({ jobId, onApplicantAdded }) {
  const [formData, setFormData] = useState({
    applicantName: '',
    applicantEmail: '',
    applicantPhone: '',
    salaryExpectation: '',
    coverLetter: '',
  });
  const [resumeFile, setResumeFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validate required fields
      if (!formData.applicantName.trim()) {
        showToast.error('Full name is required', 'Validation Error');
        setLoading(false);
        return;
      }
      if (!formData.applicantEmail.trim()) {
        showToast.error('Email is required', 'Validation Error');
        setLoading(false);
        return;
      }
      if (!formData.applicantPhone.trim()) {
        showToast.error('Phone number is required', 'Validation Error');
        setLoading(false);
        return;
      }

      // Prepare submission data
      const submitData = {
        jobPostingId: parseInt(jobId),
        applicantName: formData.applicantName.trim(),
        applicantEmail: formData.applicantEmail.trim(),
        applicantPhone: formData.applicantPhone.trim(),
      };

      // Add optional fields if provided
      if (formData.salaryExpectation) {
        submitData.salaryExpectation = parseFloat(formData.salaryExpectation);
      }
      if (formData.coverLetter) {
        submitData.coverLetter = formData.coverLetter.trim();
      }
      // Note: resume_url is optional, only include if you have a file URL

      // Backend will auto-deduplicate applicants by email
      // If email exists: reuse applicant record
      // If new email: create applicant record
      await recruitmentService.createJobApplication(submitData);
      
      setFormData({
        applicantName: '',
        applicantEmail: '',
        applicantPhone: '',
        salaryExpectation: '',
        coverLetter: '',
      });
      setResumeFile(null);
      
      showToast.success('Applicant added successfully!', 'Success');
      setIsDialogOpen(false);
      onApplicantAdded();
    } catch (error) {
      console.error('Failed to add applicant:', error);
      const errorMessage = error?.response?.data?.message || error.message || 'Could not add applicant. Please try again.';
      showToast.error(errorMessage, 'Error');
    } finally {
      setLoading(false);
    }
  };
  
  const handleInputChange = (field, value) => {
    setFormData(prev => ({...prev, [field]: value}));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setResumeFile(file);
      showToast.success(`File "${file.name}" selected`, 'File Selected');
    }
  };

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="w-4 h-4 mr-2" /> Add Applicant
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
         <DialogHeader>
           <DialogTitle>Add New Applicant</DialogTitle>
         </DialogHeader>
         <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div>
            <Label htmlFor="applicant_name">Full Name *</Label>
            <Input id="applicantName" value={formData.applicantName} onChange={e => handleInputChange('applicantName', e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="applicant_email">Email *</Label>
            <Input id="applicantEmail" type="email" value={formData.applicantEmail} onChange={e => handleInputChange('applicantEmail', e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="applicant_phone">Phone</Label>
            <Input id="applicantPhone" value={formData.applicantPhone} onChange={e => handleInputChange('applicantPhone', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="salary_expectation">Salary Expectation (₦)</Label>
            <Input id="salaryExpectation" type="number" value={formData.salaryExpectation} onChange={e => handleInputChange('salaryExpectation', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="resume">Resume/CV</Label>
            <div className="flex items-center gap-2">
              <Input id="resume" type="file" accept=".pdf,.doc,.docx" onChange={handleFileChange} />
              {resumeFile && <span className="text-sm text-green-600">{resumeFile.name}</span>}
            </div>
          </div>
          {/* <div>
            <Label htmlFor="cover_letter">Cover Letter</Label>
            <textarea id="coverLetter" rows="4" value={formData.coverLetter} onChange={e => handleInputChange('coverLetter', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical" placeholder="Tell us about yourself..." />
          </div> */}
          <DialogFooter>
            <DialogClose asChild>
                <Button type="button" variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
              Save Applicant
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
