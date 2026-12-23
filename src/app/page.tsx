import { PortfolioPage, generatePortfolioMetadata } from "@portfolio/ui";

// The page counts years of experience from today's date, so rebuild it at most once a day.
export const revalidate = 86400;

export const generateMetadata = generatePortfolioMetadata;

export default PortfolioPage;
