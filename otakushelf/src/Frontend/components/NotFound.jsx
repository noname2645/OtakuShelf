import React, { useEffect } from 'react';
import { Header } from './header.jsx';
import BottomNavBar from "./bottom.jsx";
import Footer from './footer.jsx';
import ErrorPage from './ErrorPage.jsx';
import { usePageLoader } from './PageLoaderContext.jsx';
import usePageMeta from '../hooks/usePageMeta.js';

const NotFound = () => {
  const { finishLoading } = usePageLoader();
  useEffect(() => { finishLoading(); }, [finishLoading]);
  usePageMeta("Page Not Found — 404 | AnimeRegistry", "The page you are looking for does not exist.", { robots: "noindex, nofollow" });
  return (
    <>
      <Header />
      <ErrorPage type="404" />
      <Footer />
      <BottomNavBar />
    </>
  );
};

export default NotFound;
