import { companyService } from '@/api/company.service';
import { useLoad } from './use-load';

const NO_COMPANIES = [];
const fetchCompanies = () => companyService.getCompanies({ rows: 40 });

export const useCompanies = () => {
  const { data, loading, error, reload } = useLoad(fetchCompanies);

  return { allCompanies: data?.data ?? NO_COMPANIES, loadingCompanies: loading, companiesError: error, reloadCompanies: reload };
};
