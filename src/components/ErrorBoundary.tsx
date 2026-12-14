import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  public componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      let friendlyMessage =
        'Đã xảy ra sự cố khi tải dữ liệu. Vui lòng thử tải lại trang hoặc đăng nhập lại.';
      if (this.state.message.includes('Quota exceeded')) {
        friendlyMessage =
          'Hệ thống cơ sở dữ liệu đã đạt giới hạn miễn phí trong ngày và sẽ tự động đặt lại vào ngày mai.';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          'Tài khoản hiện tại không đủ quyền thực hiện thao tác này. Vui lòng kiểm tra lại tài khoản đăng nhập.';
      }

      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
            <h1 className="text-xl font-bold text-slate-900 mb-2">
              Rất tiếc, ứng dụng gặp sự cố
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors cursor-pointer"
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
