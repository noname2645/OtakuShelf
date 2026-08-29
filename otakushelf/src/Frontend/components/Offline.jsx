import React, { useEffect } from 'react';
import { Header } from './header.jsx';
import BottomNavBar from "./bottom.jsx";
import Footer from './footer.jsx';
import ErrorPage from './ErrorPage.jsx';
import { usePageLoader } from './PageLoaderContext.jsx';
import usePageMeta from '../hooks/usePageMeta.js';

const Offline = () => {
  const { finishLoading } = usePageLoader();
  useEffect(() => { finishLoading(); }, [finishLoading]);
  usePageMeta("You Are Offline | AnimeRegistry", "Check your connection and try again.", { robots: "noindex, nofollow" });
  return (
    <>
      <Header />
      <ErrorPage type="offline" />
      <Footer />
      <BottomNavBar />
    </>
  );
};

export default Offline;
