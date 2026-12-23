import { matchPath, useLocation } from 'react-router-dom';

// ----------------------------------------------------------------------

type ReturnType = boolean;

export function useActiveLink(path: string, deep = true, activePaths?: string[]): ReturnType {
  const { pathname } = useLocation();

  const normalActive = path ? !!matchPath({ path, end: true }, pathname) : false;

  const deepActive = path ? !!matchPath({ path, end: false }, pathname) : false;

  const extraActive = !!activePaths?.some((item) => !!matchPath({ path: item, end: false }, pathname));

  return (deep ? deepActive : normalActive) || extraActive;
}
