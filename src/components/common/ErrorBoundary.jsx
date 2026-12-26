import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi kesalahan yang tidak terduga.'
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetError = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#F8FAFC',
            fontFamily: 'inherit'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '380px',
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '20px',
              padding: '24px',
              textAlign: 'center',
              boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.12)'
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                background: '#FEF2F2',
                color: '#DC2626',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '14px'
              }}
            >
              <AlertTriangle size={24} />
            </div>
            <h2
              style={{
                margin: '0 0 8px',
                fontSize: '17px',
                fontWeight: 800,
                color: '#0F172A'
              }}
            >
              Terjadi Gangguan Tampilan
            </h2>
            <p
              style={{
                margin: '0 0 18px',
                fontSize: '13px',
                lineHeight: 1.5,
                color: '#64748B'
              }}
            >
              Aplikasi mengalami kesalahan sementara. Data cloud Anda tetap aman. Silakan muat ulang halaman untuk melanjutkan.
            </p>
            {this.state.errorMessage && (
              <div
                style={{
                  marginBottom: '18px',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  fontSize: '11.5px',
                  color: '#475569',
                  wordBreak: 'break-word'
                }}
              >
                {this.state.errorMessage}
              </div>
            )}
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={this.handleResetError}
                style={{
                  flex: 1,
                  height: '40px',
                  borderRadius: '12px',
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#334155',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  flex: 1,
                  height: '40px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#1665D8',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <RefreshCw size={14} />
                <span>Muat Ulang</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
