import { MainLayout } from './layouts/MainLayout';

function Dashboard() {
  return (
    <MainLayout>
      <div className="text-center py-16">
        <h2 className="text-4xl font-bold text-gray-900 mb-4">ParikshaHub</h2>
        <p className="text-2xl text-gray-600 mb-2">Examination Management Platform</p>
        <p className="text-lg text-green-600 font-medium">System initialization successful.</p>
      </div>
    </MainLayout>
  );
}

export default Dashboard;
