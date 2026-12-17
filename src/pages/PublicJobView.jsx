import { recruitmentService } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Briefcase, Building2, Calendar, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

export default function PublicJobView() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get('id');
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) {return setLoading(false);}
    recruitmentService
      .getJobPostingById(id)
      .then((res) => setJob(res?.data || res))
      .catch(() => setError('Job posting not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!job) {return;}
    document.title = `${job.title} | Orbit360`;
    const setMeta = (name, content, prop = false) => {
      const attr = prop ? 'property' : 'name';
      let el = document.querySelector(`meta[${attr}="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };
    const url = window.location.href;
    setMeta('description', job.description);
    setMeta('og:title', job.title, true);
    setMeta('og:description', job.description, true);
    setMeta('og:url', url, true);
    setMeta('og:type', 'website', true);
  }, [job]);

  if (loading)
    {return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );}

  if (error || !job)
    {return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        {error || 'Job not found.'}
      </div>
    );}

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-lg p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center shrink-0">
            <Briefcase className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{job.title}</h1>
            <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-500">
              {job.department && (
                <span className="flex items-center gap-1">
                  <Building2 className="w-4 h-4" />
                  {job.department}
                </span>
              )}
              {job.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {job.location}
                </span>
              )}
              {job.posted_date && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {new Date(job.posted_date).toLocaleDateString()}
                </span>
              )}
            </div>
            <div className="flex gap-2 mt-3 flex-wrap">
              {job.employment_type && (
                <Badge variant="secondary" className="capitalize">
                  {job.employment_type.replace('_', ' ')}
                </Badge>
              )}
              {job.salary_range && <Badge variant="outline">{job.salary_range}</Badge>}
            </div>
          </div>
        </div>

        <hr />

        <div>
          <h2 className="text-lg font-semibold text-gray-800 mb-2">Job Description</h2>
          <p className="text-gray-700 whitespace-pre-line leading-relaxed">{job.description}</p>
        </div>

        {job.requirements && (
          <div>
            <h2 className="text-lg font-semibold text-gray-800 mb-2">Requirements</h2>
            <p className="text-gray-700 whitespace-pre-line leading-relaxed">{job.requirements}</p>
          </div>
        )}
      </div>
    </div>
  );
}
