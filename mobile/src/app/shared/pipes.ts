import { Pipe, PipeTransform } from '@angular/core';
import { STATUS_LABEL } from '../core/models';

@Pipe({ name: 'initials', standalone: true })
export class InitialsPipe implements PipeTransform {
  transform(name?: string | null): string {
    if (!name) return '?';
    return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  }
}

@Pipe({ name: 'statusLabel', standalone: true })
export class StatusLabelPipe implements PipeTransform {
  transform(status?: string | null): string {
    return STATUS_LABEL[status || ''] || status || '';
  }
}

/** Convierte 'YYYY-MM-DD HH:mm:ss' (MySQL) en Date local para usar con DatePipe. */
@Pipe({ name: 'sqlDate', standalone: true })
export class SqlDatePipe implements PipeTransform {
  transform(value?: string | null): Date | null {
    if (!value) return null;
    const [d, t = '00:00:00'] = value.replace('T', ' ').split(' ');
    const [y, m, day] = d.split('-').map(Number);
    const [h, mi, s] = t.split(':').map((x) => parseInt(x, 10) || 0);
    return new Date(y, m - 1, day, h, mi, s);
  }
}

export const SHARED_PIPES = [InitialsPipe, StatusLabelPipe, SqlDatePipe];
