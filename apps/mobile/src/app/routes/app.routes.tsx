import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { TabBar } from "@/app/components/organisms/tab-bar";
import { ChatPage } from "@/app/pages/chat/chat-page";
import { FlowEditorPage } from "@/app/pages/flow-editor/flow-editor-page";
import { FlowsPage } from "@/app/pages/flows/flows-page";
import { MilestonePage } from "@/app/pages/milestone/milestone-page";
import { MoneyPage } from "@/app/pages/money/money-page";
import { TaskPage } from "@/app/pages/task/task-page";
import { TasksPage } from "@/app/pages/tasks/tasks-page";
import { TodayPage } from "@/app/pages/today/today-page";
import { useFlowNoticeQueries } from "@/queries/flow-notice.queries";
import { useAndroidBack } from "./use-android-back";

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
  useFlowNoticeQueries();
  useAndroidBack();
  return (
    <Routes>
      <Route element={<TabLayout />}>
        <Route path="/" element={<TodayPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/milestones/:milestoneId" element={<MilestonePage />} />
        <Route path="/flows" element={<FlowsPage />} />
        <Route path="/money" element={<MoneyPage />} />
      </Route>
      {/* A tarefa troca a barra de abas pelas ações dela. */}
      <Route path="/tasks/:taskId" element={<TaskPage />} />
      {/* O diagrama ocupa a tela inteira, com as ações dele embaixo. */}
      <Route path="/flows/:flowId" element={<FlowEditorPage />} />
      {/* O chat ocupa a tela inteira, sem a barra (chat.md, BR-C12). */}
      <Route path="/chat" element={<ChatPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
