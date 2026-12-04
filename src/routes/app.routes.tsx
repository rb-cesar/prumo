import { Outlet, Route, Routes } from "react-router-dom";
import { TabBar } from "../pages/_shared/components/tab-bar";
import { ChatPage } from "../pages/chat/chat-page";
import { GoalsPage } from "../pages/goals/goals-page";
import { HistoryPage } from "../pages/history/history-page";
import { MoneyPage } from "../pages/money/money-page";
import { TasksPage } from "../pages/tasks/tasks-page";
import { TodayPage } from "../pages/today/today-page";

/** A base das telas comuns: o conteúdo troca e a barra de baixo fica. */
function TabLayout() {
  return (
    <>
      <Outlet />
      <TabBar />
    </>
  );
}

/** Qual endereço abre cada tela. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<TabLayout />}>
        <Route path="/" element={<TodayPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/money" element={<MoneyPage />} />
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/history" element={<HistoryPage />} />
      </Route>
      {/* O chat ocupa a tela inteira, sem a barra (chat.md, BR-C12). */}
      <Route path="/chat" element={<ChatPage />} />
    </Routes>
  );
}
