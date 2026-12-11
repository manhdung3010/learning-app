import type { ReactNode } from 'react';
import { ExamResult } from '../features/exam/ExamResult';
import { ExamRun } from '../features/exam/ExamRun';
import { ExamScreen } from '../features/exam/ExamScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { ImportScreen } from '../features/import/ImportScreen';
import { PracticeRun } from '../features/practice/PracticeRun';
import { PracticeScreen } from '../features/practice/PracticeScreen';
import { StatsScreen } from '../features/stats/StatsScreen';
import { EmptyState } from '../ui/EmptyState';
import type { Route } from './route';

function ComingSoon({ name }: { name: string }) {
  return <EmptyState title={name} body="Màn hình này sẽ được làm trong các task kế tiếp." />;
}

/** Các task sau thay từng dòng ComingSoon bằng màn hình thật. */
export function renderRoute(route: Route): ReactNode {
  switch (route.path) {
    case '/':
      return <HomeScreen />;
    case '/stats':
      return <StatsScreen />;
    case '/import':
      return <ImportScreen />;
    case '/library':
      return <ComingSoon name="Thư viện" />;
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
    case '/review/run':
      return <ComingSoon name="Ôn tập" />;
    case '/flashcard':
    case '/flashcard/run':
      return <ComingSoon name="Flashcard" />;
    default:
      return <EmptyState title="Không tìm thấy trang" />;
  }
}
