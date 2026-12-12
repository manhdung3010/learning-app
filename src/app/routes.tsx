import { Fragment, type ReactNode } from 'react';
import { ExamResult } from '../features/exam/ExamResult';
import { ExamRun } from '../features/exam/ExamRun';
import { ExamScreen } from '../features/exam/ExamScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { ImportScreen } from '../features/import/ImportScreen';
import { FlashcardRun } from '../features/flashcard/FlashcardRun';
import { FlashcardScreen } from '../features/flashcard/FlashcardScreen';
import { LibraryScreen } from '../features/library/LibraryScreen';
import { PracticeRun } from '../features/practice/PracticeRun';
import { PracticeScreen } from '../features/practice/PracticeScreen';
import { ReviewRun } from '../features/review/ReviewRun';
import { ReviewScreen } from '../features/review/ReviewScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { StatsScreen } from '../features/stats/StatsScreen';
import { PlayScreen } from '../features/play/PlayScreen';
import { EmptyState } from '../ui/EmptyState';
import type { Route } from './route';

/** Ánh xạ đường dẫn hash tới màn hình. */
export function renderRoute(route: Route): ReactNode {
  // key theo cả đường dẫn lẫn query: đổi ?id=A sang ?id=B sẽ dựng lại màn hình.
  return <Fragment key={`${route.path}?${route.params.toString()}`}>{routeElement(route)}</Fragment>;
}

function routeElement(route: Route): ReactNode {
  switch (route.path) {
    case '/':
      return <HomeScreen />;
    case '/stats':
      return <StatsScreen />;
    case '/settings':
      return <SettingsScreen />;
    case '/import':
      return <ImportScreen />;
    case '/library':
      return <LibraryScreen />;
    case '/practice':
      return <PracticeScreen />;
    case '/practice/run':
      return <PracticeRun params={route.params} />;
    case '/exam':
      return <ExamScreen />;
    case '/exam/run':
      return <ExamRun id={route.params.get('id')} />;
    case '/exam/result':
      return <ExamResult id={route.params.get('id')} />;
    case '/review':
      return <ReviewScreen />;
    case '/review/run':
      return <ReviewRun />;
    case '/flashcard':
      return <FlashcardScreen />;
    case '/flashcard/run':
      return <FlashcardRun params={route.params} />;
    case '/play':
      return <PlayScreen />;
    default:
      return <EmptyState title="Không tìm thấy trang" />;
  }
}
