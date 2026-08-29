import React, { useEffect } from 'react';
import { Header } from './header.jsx';
import BottomNavBar from "./bottom.jsx";
import Footer from './footer.jsx';
import ErrorPage from './ErrorPage.jsx';
import { usePageLoader } from './PageLoaderContext.jsx';
import usePageMeta from '../hooks/usePageMeta.js';

const ServerError = () => {
  const { finishLoading } = usePageLoader();
  useEffect(() => { finishLoading(); }, [finishLoading]);
  usePageMeta("Server Error — 500 | AnimeRegistry", "Something went wrong.", { robots: "noindex, nofollow" });
  return (
    <>
      <Header />
      <ErrorPage type="500" />
      <Footer />
      <BottomNavBar />
    </>
  );
};

export default ServerError;
